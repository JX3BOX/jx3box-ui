const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const mitt = require("mitt");
const { parse } = require("@vue/compiler-sfc");
const { baseParse } = require("@vue/compiler-dom");

test("arrow click stops propagation even if Vue replaces the clicked SVG before document handles it", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "../src/LeftSidebar.vue"), "utf8");
    const { descriptor } = parse(source);
    const template = baseParse(descriptor.template.content);
    const aside = template.children.find((node) => node.tag === "aside");
    const toggle = aside.children.find((node) => node.tag === "span");
    const click = toggle.props.find((prop) => prop.name === "on" && prop.arg.content === "click");
    assert.ok(click.modifiers.some((modifier) => (modifier.content || modifier) === "stop"));
});

function mountSidebar(width) {
    const source = fs.readFileSync(path.resolve(__dirname, "../src/LeftSidebar.vue"), "utf8");
    const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
        .replace(/^import .+;$/gm, "")
        .replace("export default", "return");
    const Bus = mitt();
    const listeners = new Map();
    const document = {
        addEventListener: (name, handler) => listeners.set(name, handler),
        removeEventListener: (name, handler) => {
            if (listeners.get(name) === handler) listeners.delete(name);
        },
    };
    const component = Function("Bus", "JX3BOX", "i18nMixin", "window", "document", script)(
        Bus, {}, {}, { innerWidth: width }, document
    );
    const arrow = {};
    const content = {};
    const vm = { isOpen: true, $el: { contains: (target) => target === arrow || target === content } };
    component.mounted.call(vm);
    return { component, vm, arrow, content, listeners };
}

test("tablet arrow stays open after its click bubbles; only outside clicks close it", () => {
    const { component, vm, arrow, content, listeners } = mountSidebar(1194);
    assert.equal(vm.isOpen, false);
    component.methods.toggleLeftSide.call(vm);
    listeners.get("click")({ target: arrow });
    assert.equal(vm.isOpen, true);
    listeners.get("click")({ target: content });
    assert.equal(vm.isOpen, true);
    listeners.get("click")({ target: {} });
    assert.equal(vm.isOpen, false);
    component.methods.toggleLeftSide.call(vm);
    listeners.get("click")({ target: arrow });
    component.methods.toggleLeftSide.call(vm);
    listeners.get("click")({ target: arrow });
    assert.equal(vm.isOpen, false);
    component.beforeUnmount.call(vm);
    assert.equal(listeners.size, 0);
});

test("desktop sidebar stays open without a document dismissal listener", () => {
    const { vm, listeners } = mountSidebar(1200);
    assert.equal(vm.isOpen, true);
    assert.equal(listeners.size, 0);
});
