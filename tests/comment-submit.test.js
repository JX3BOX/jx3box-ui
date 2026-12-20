const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const axios = require("axios");

function createService(status, data) {
    const notifications = [];
    // Exercise the service's actual Axios status validation without a live write.
    const client = axios.create({
        adapter: async (config) => {
            const response = { status, statusText: String(status), data, config, headers: {} };
            if (!config.validateStatus || config.validateStatus(status)) return response;
            throw new axios.AxiosError("Request failed", undefined, config, undefined, response);
        },
    });
    const source = fs
        .readFileSync(path.join(__dirname, "../service/comment.js"), "utf8")
        .replace(/^import .*;\n/gm, "")
        .replace(/export /g, "");
    const context = vm.createContext({
        JX3BOX: { __Links: { account: { login: "/login", email_verify: "/verify" } } },
        Notification: {
            warning: (value) => notifications.push({ ...value, type: "warning" }),
            error: (value) => notifications.push({ ...value, type: "error" }),
        },
        $next: () => client,
        window: { location: { href: "/article" } },
    });
    vm.runInContext(
        source + "\nglobalThis.submit = POST; globalThis.get = GET; globalThis.put = PUT; globalThis.del = DELETE;",
        context
    );
    return {
        submit: context.submit,
        get: context.get,
        put: context.put,
        del: context.del,
        notifications,
    };
}

for (const endpoint of ["/comment", "/comment/1/reply"]) {
    for (const status of [200, 201, 202, 204]) {
        test(`${endpoint} accepts HTTP ${status}`, async () => {
            const data = status === 204 ? "" : { id: 123 };
            const { submit, notifications } = createService(status, data);
            assert.deepEqual(await submit(endpoint, null, { content: "test" }), data);
            assert.equal(notifications.length, 0);
        });
    }
    for (const status of [400, 401, 403, 406, 423, 500]) {
        test(`${endpoint} rejects HTTP ${status}`, async () => {
            const { submit } = createService(status, { msg: "failed" });
            await assert.rejects(submit(endpoint, null, { content: "test" }), (err) => err.response.status === status);
        });
    }
}

// Load the real Options API methods, replacing only external imports.
function loadMethods(file, overrides = {}) {
    const babel = require("@babel/core");
    const bindings = {};
    const source = fs.readFileSync(path.join(__dirname, "..", file), "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];
    const result = babel.transformSync(source, {
        configFile: false,
        babelrc: false,
        plugins: [
            ({ types: t }) => ({
                visitor: {
                    ImportDeclaration(node) {
                        for (const specifier of node.node.specifiers) bindings[specifier.local.name] = {};
                        node.remove();
                    },
                    ExportDefaultDeclaration(node) {
                        node.replaceWith(
                            t.expressionStatement(
                                t.assignmentExpression(
                                    "=",
                                    t.memberExpression(t.identifier("globalThis"), t.identifier("component")),
                                    node.node.declaration
                                )
                            )
                        );
                    },
                },
            }),
        ],
    });
    const context = vm.createContext({ ...bindings, ...overrides });
    vm.runInContext(result.code, context);
    return context.component.methods;
}

for (const data of [{ code: 0 }, { code: "0" }, { code: 200 }, { id: 123 }, null, ""]) {
    test(`successful response body ${JSON.stringify(data)} is passed through`, async () => {
        const { submit, notifications } = createService(200, data);
        assert.deepEqual(await submit("/comment", null, {}), data);
        assert.equal(notifications.length, 0);
    });
}

for (const [file, method, refresh] of [
    ["src/single/Comment.vue", "userSubmitInputForm", "reloadCommentList"],
    ["src/comment/CommentWithReply.vue", "addNewReply", "loadReplyList"],
]) {
    for (const succeeds of [true, false]) {
        test(`${file}: ${succeeds ? "success clears draft and refreshes" : "failure preserves draft"}`, async () => {
            const notifications = [];
            let cleared = 0;
            let refreshed = 0;
            const methods = loadMethods(file, {
                POST: () => (succeeds ? Promise.resolve({ code: 200 }) : Promise.reject(new Error("failed"))),
            });
            const instance = {
                baseAPI: "/api",
                baseApi: "/api",
                item: { id: 1 },
                pager: { index: 1 },
                $notify: (value) => notifications.push(value),
                $jx3boxT: (key, fallback) => fallback,
                [refresh]: () => {
                    refreshed++;
                },
            };
            methods[method].call(instance, { content: "draft" }, () => {
                cleared++;
            });
            await new Promise((resolve) => setImmediate(resolve));
            assert.equal(cleared, Number(succeeds));
            assert.equal(refreshed, Number(succeeds));
            assert.equal(notifications.length, Number(succeeds));
            if (succeeds) assert.equal(notifications[0].type, "success");
        });
    }
}

for (const file of ["CommentInputForm", "CommentContent", "ReplyForReply"]) {
    test(`${file}: upload completion waits for submit success and preserves edited draft`, () => {
        const methods = loadMethods(`src/comment/${file}.vue`);
        let clear;
        const instance = {
            ...methods,
            newComment: { content: "draft" },
            content: "draft",
            $emit: (event, payload, callback) => {
                clear = callback;
            },
        };
        methods.attachmentUploadFinish.call(instance, ["https://example.com/image.png"]);
        const read = () => (file === "ReplyForReply" ? instance.content : instance.newComment.content);
        assert.equal(read(), "draft");
        if (file === "ReplyForReply") instance.content = "new draft";
        else instance.newComment.content = "new draft";
        assert.equal(clear(), false);
        assert.equal(read(), "new draft");
        methods.attachmentUploadFinish.call(instance, []);
        assert.equal(clear(), true);
        assert.equal(read(), "");
    });
}

test("nested reply forwards success callback through ReplyItem and ReplyList", () => {
    const itemMethods = loadMethods("src/comment/ReplyItem.vue");
    const listMethods = loadMethods("src/comment/ReplyList.vue");
    let onSuccess;
    const instance = {
        reply: { id: 2, userId: 3 },
        showReplyForReplyFrom: true,
        $emit: (event, data, callback) =>
            listMethods.addReply.call(
                {
                    $emit: (name, payload, forwarded) => {
                        assert.equal(payload.replyForUID, 3);
                        assert.equal(payload.replyForCommentId, 2);
                        onSuccess = forwarded;
                    },
                },
                data,
                callback
            ),
    };
    itemMethods.doReply.call(instance, {}, () => false);
    assert.equal(instance.showReplyForReplyFrom, true);
    onSuccess();
    assert.equal(instance.showReplyForReplyFrom, true);
    itemMethods.doReply.call(instance, {}, () => true);
    onSuccess();
    assert.equal(instance.showReplyForReplyFrom, false);
});

for (const [file, method, uploadError] of [
    ["CommentInputForm", "onSubmit", "attachmentUploadError"],
    ["CommentContent", "submit", "attachmentUplodError"],
    ["ReplyForReply", "submitReply", "attachmentUploadError"],
]) {
    test(`${file}: blocks duplicate submissions until settled and unlocks on upload failure`, () => {
        const methods = loadMethods(`src/comment/${file}.vue`);
        let submits = 0;
        let settle;
        const instance = {
            ...methods,
            $refs: {},
            disableSubmitBtn: false,
            newComment: { content: "draft" },
            content: "draft",
            $emit: (name, data, clear, onSettled) => {
                submits++;
                settle = onSettled;
            },
        };
        instance[method]();
        assert.equal(instance.disableSubmitBtn, true);
        instance[method]();
        assert.equal(submits, 1);
        settle();
        assert.equal(instance.disableSubmitBtn, false);
        instance[method]();
        assert.equal(submits, 2);
        instance[uploadError]();
        assert.equal(instance.disableSubmitBtn, false);
    });
}

test("quick reply shares the submission lock and releases it on settlement", () => {
    const methods = loadMethods("src/comment/CommentInputForm.vue");
    let submits = 0;
    let settle;
    const instance = {
        ...methods,
        disableSubmitBtn: false,
        $emit: (event, data, clear, callback) => {
            submits++;
            settle = callback;
            assert.equal(clear, undefined);
        },
    };
    instance.onQuickReply("hello");
    instance.onQuickReply("hello");
    instance.onSubmit();
    assert.equal(submits, 1);
    settle();
    assert.equal(instance.disableSubmitBtn, false);
});

for (const [file, method, refresh] of [
    ["src/single/Comment.vue", "userSubmitInputForm", "reloadCommentList"],
    ["src/comment/CommentWithReply.vue", "addNewReply", "loadReplyList"],
]) {
    for (const succeeds of [true, false]) {
        test(`${file}: submission settlement always unlocks, success=${succeeds}`, async () => {
            let resolve;
            let reject;
            let settled = 0;
            const pending = new Promise((res, rej) => {
                resolve = res;
                reject = rej;
            });
            const methods = loadMethods(file, { POST: () => pending });
            const instance = {
                baseAPI: "/api",
                baseApi: "/api",
                item: { id: 1 },
                pager: { index: 1 },
                $notify() {},
                $jx3boxT: (key, text) => text,
                [refresh]: () => Promise.resolve(),
            };
            const request = methods[method].call(instance, {}, undefined, () => {
                settled++;
            });
            assert.equal(settled, 0);
            if (succeeds) resolve({});
            else reject(new Error("network failed"));
            await request;
            assert.equal(settled, 1);
        });
    }
    test(`${file}: POST succeeds and GET fails with a contextual warning only`, async () => {
        const service = createService(500, { msg: "server error" });
        const notifications = [];
        let cleared = 0;
        let settled = 0;
        const methods = loadMethods(file, { POST: () => Promise.resolve({}), GET: service.get });
        const instance = {
            ...methods,
            baseAPI: "/api",
            baseApi: "/api",
            item: { id: 1 },
            pager: { index: 1 },
            $notify: (value) => notifications.push(value),
            $jx3boxT: (key, text) => text,
        };
        await instance[method](
            {},
            () => {
                cleared++;
            },
            () => {
                settled++;
            }
        );
        assert.equal(cleared, 1);
        assert.equal(settled, 1);
        assert.equal(notifications.length, 1);
        assert.equal(notifications[0].type, "success");
        assert.equal(service.notifications.length, 1);
        assert.equal(service.notifications[0].type, "warning");
        assert.match(service.notifications[0].message, /已提交.*列表刷新失败.*无需重复提交/);
        assert.equal(instance.loading, file.includes("single") ? false : undefined);
    });
}

test("nested reply forwards settlement even when submission fails", () => {
    const item = loadMethods("src/comment/ReplyItem.vue");
    const list = loadMethods("src/comment/ReplyList.vue");
    let settled = 0;
    const instance = {
        reply: { id: 2, userId: 3 },
        showReplyForReplyFrom: true,
        $emit: (event, data, clear, onSettled) =>
            list.addReply.call(
                {
                    $emit: (name, payload, onSuccess, callback) => callback(),
                },
                data,
                clear,
                onSettled
            ),
    };
    item.doReply.call(
        instance,
        {},
        () => {
            throw new Error("must not clear");
        },
        () => {
            settled++;
        }
    );
    assert.equal(settled, 1);
    assert.equal(instance.showReplyForReplyFrom, true);
});

const businessErrorCases = [
    {
        name: "numeric 400 with message",
        body: { code: 400, msg: "请先完成账号认证" },
        expectedCode: 400,
        expectedType: "warning",
        expectedMessage: "请先完成账号认证",
    },
    {
        name: "string 400 with message",
        body: { code: "400", msg: "账号未认证" },
        expectedCode: 400,
        expectedType: "warning",
        expectedMessage: "账号未认证",
    },
    {
        name: "numeric 406 with message",
        body: { code: 406, msg: "内容不合法" },
        expectedCode: 406,
        expectedType: "warning",
        expectedMessage: "内容不合法",
    },
    {
        name: "numeric 400 without message",
        body: { code: 400 },
        expectedCode: 400,
        expectedType: "warning",
        expectedMessage: "提交内容不合法,请重新提交",
    },
    {
        name: "numeric 500 with message",
        body: { code: 500, msg: "服务异常" },
        expectedCode: 500,
        expectedType: "error",
        expectedMessage: "服务异常",
    },
    {
        name: "negative code without message",
        body: { code: -1 },
        expectedCode: -1,
        expectedType: "error",
        expectedMessage: "系统错误,请稍后重试!",
    },
];

for (const [methodName, callFn] of [
    ["POST /comment", (svc) => svc.submit("/comment", null, { content: "test" })],
    ["POST /comment/1/reply", (svc) => svc.submit("/comment/1/reply", null, { content: "test" })],
    ["PUT", (svc) => svc.put("/comment/1/top/set")],
    ["DELETE", (svc) => svc.del("/comment/1")],
    ["GET", (svc) => svc.get("/comment/page/1")],
]) {
    for (const tc of businessErrorCases) {
        test(`${methodName} rejects HTTP 200 business error (${tc.name})`, async () => {
            const svc = createService(200, tc.body);
            await assert.rejects(
                callFn(svc),
                (err) => err?.isBusinessError === true && err?.code === tc.expectedCode
            );
            assert.equal(svc.notifications.length, 1);
            assert.equal(svc.notifications[0].type, tc.expectedType);
            assert.equal(svc.notifications[0].title, "系统");
            assert.equal(svc.notifications[0].message, tc.expectedMessage);
            assert.equal(typeof svc.notifications[0].message, "string");
            assert.doesNotMatch(svc.notifications[0].title, /200|OK/);
        });
    }
}

for (const [file, method, refresh] of [
    ["src/single/Comment.vue", "userSubmitInputForm", "reloadCommentList"],
    ["src/comment/CommentWithReply.vue", "addNewReply", "loadReplyList"],
]) {
    test(`${file}: HTTP 200 code 400 warns once, does not notify success, preserves draft, and settles`, async () => {
        const svc = createService(200, { code: 400, msg: "请先完成账号认证" });
        const notifications = [];
        let cleared = 0;
        let refreshed = 0;
        let settled = 0;
        const methods = loadMethods(file, { POST: svc.submit });
        const instance = {
            baseAPI: "/api",
            baseApi: "/api",
            item: { id: 1 },
            pager: { index: 1 },
            showMask: false,
            authMasked: false,
            $notify: (value) => notifications.push(value),
            $jx3boxT: (key, fallback) => fallback,
            [refresh]: () => {
                refreshed++;
            },
        };
        await methods[method].call(
            instance,
            { content: "draft" },
            () => {
                cleared++;
            },
            () => {
                settled++;
            }
        );
        assert.equal(cleared, 0);
        assert.equal(refreshed, 0);
        assert.equal(settled, 1);
        assert.equal(notifications.length, 0);
        assert.equal(svc.notifications.length, 1);
        assert.equal(svc.notifications[0].type, "warning");
        assert.equal(svc.notifications[0].message, "请先完成账号认证");
    });
}

test("nested reply forms include auth mask markup and CSS styles", () => {
    for (const file of ["src/comment/CommentContent.vue", "src/comment/ReplyForReply.vue"]) {
        const content = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
        assert.match(content, /class="c-comment-subbox"/);
        assert.match(content, /<div class="u-mask">/);
        assert.match(content, /href="\/dashboard\/auth"/);
        const styleBlock = content.match(/<style[^>]*>([\s\S]*?)<\/style>/)[1];
        assert.match(styleBlock, /\.c-comment-subbox\s*\{[\s\S]*?\.u-mask\s*\{/);
    }
});

test("Comment.vue propagates :auth-masked through nested reply components", () => {
    const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
    const commentVue = read("src/single/Comment.vue");
    assert.equal((commentVue.match(/:auth-masked="showMask"/g) || []).length, 3);
    assert.match(read("src/comment/CommentWithReply.vue"), /<CommentContent[\s\S]*?:auth-masked="authMasked"/);
    assert.match(read("src/comment/CommentWithReply.vue"), /<ReplyList[\s\S]*?:auth-masked="authMasked"/);
    assert.match(read("src/comment/ReplyList.vue"), /<reply-item[\s\S]*?:auth-masked="authMasked"/);
    assert.match(read("src/comment/ReplyItem.vue"), /<ReplyForReply[\s\S]*?:auth-masked="authMasked"/);
});

for (const [file, method] of [
    ["src/comment/CommentInputForm.vue", "onSubmit"],
    ["src/comment/CommentInputForm.vue", "onQuickReply"],
    ["src/comment/CommentContent.vue", "submit"],
    ["src/comment/ReplyForReply.vue", "submitReply"],
]) {
    test(`${file}.${method}: blocks submission when authMasked is true`, () => {
        const methods = loadMethods(file);
        let emits = 0;
        const instance = {
            ...methods,
            authMasked: true,
            disableSubmitBtn: false,
            $refs: {},
            $emit: () => {
                emits++;
            },
        };
        instance[method]("hello");
        assert.equal(emits, 0);
        assert.equal(instance.disableSubmitBtn, false);
    });
}

for (const [file, method, flag] of [
    ["src/single/Comment.vue", "userSubmitInputForm", "showMask"],
    ["src/comment/CommentWithReply.vue", "addNewReply", "authMasked"],
]) {
    test(`${file}.${method}: skips POST and settles when ${flag} is true`, async () => {
        let posts = 0;
        let settled = 0;
        let cleared = 0;
        const methods = loadMethods(file, {
            POST: () => {
                posts++;
                return Promise.resolve({});
            },
        });
        const instance = {
            baseAPI: "/api",
            baseApi: "/api",
            item: { id: 1 },
            [flag]: true,
        };
        await methods[method].call(
            instance,
            { content: "draft" },
            () => {
                cleared++;
            },
            () => {
                settled++;
            }
        );
        assert.equal(posts, 0);
        assert.equal(cleared, 0);
        assert.equal(settled, 1);
    });
}
