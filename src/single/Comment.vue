<template>
    <el-container class="c-comment" :class="{ 'c-comment-mask': showMask }" v-loading="loading">
        <el-main>
            <CommentInputForm :support-video="supportVideo" :auth-masked="showMask" @submit="userSubmitInputForm" />
            <div class="c-comment-panel">
                <div class="u-order">
                    <span class="u-label">{{ $jx3boxT("jx3boxUi.comment.sortMode", "排序模式：") }}</span>
                    <el-radio-group v-model="isDesc" @change="changeOrder" size="small">
                        <el-radio-button value="DESC">{{ $jx3boxT("jx3boxUi.comment.desc", "最后靠前") }}</el-radio-button>
                        <el-radio-button value="ASC">{{ $jx3boxT("jx3boxUi.comment.asc", "最早靠前") }}</el-radio-button>
                    </el-radio-group>
                </div>
                <div class="u-op">
                    <el-switch
                        class="c-comment-panel-likes"
                        v-model="orderByLikes"
                        @change="changeOrderByLikes"
                        :active-text="$jx3boxT('jx3boxUi.comment.likesFirst', '获赞靠前')"
                    >
                    </el-switch>
                    <el-switch
                        class="c-comment-panel-likes"
                        v-model="openWhiteList"
                        @change="changeWhiteList"
                        v-if="commentPower.is_author || commentPower.is_editor"
                        :active-text="$jx3boxT('jx3boxUi.comment.openWhitelist', '开启过滤')"
                        :title="$jx3boxT('jx3boxUi.comment.openWhitelistTip', '开启过滤后，仅设为显示的评论可被其他人所见')"
                    >
                    </el-switch>
                </div>
            </div>
            <template v-if="isNormal">
                <div v-for="item in commentList" :key="item.id" class="c-comment-list">
                    <!-- <CommentAvatar
                        :user-avatar="showAvatar(item.avatar)"
                        :user-href="profileLink(item.userId)"
                        :username="item.displayName"
                        :avatarFrame="item.user_avatar_frame"
                        :withFrame="true"
                        :avatarSize="48"
                    /> -->
                    <CommentWithReply
                        :base-api="baseAPI"
                        :item="item"
                        :category="category"
                        :power="commentPower"
                        :support-video="supportVideo"
                        :auth-masked="showMask"
                        :skin="commentSkins[item.userId]"
                        @deleteComment="deleteComment"
                        @setTopComment="setTopComment"
                        @setStarComment="setStarComment"
                        :user-href="profileLink(item.userId)"
                        :username="item.displayName"
                        @setWhiteComment="setWhiteComment"
                        @setLikeComment="setLikeComment"
                        @hide="hideComment"
                    />
                </div>

                <div class="c-comment-pages">
                    <CommentInputForm
                        @submit="userSubmitInputForm"
                        :isBottom="commentList.length > 5"
                        :support-video="supportVideo"
                        :auth-masked="showMask"
                        v-if="commentList.length > 5"
                    />
                    <div class="u-pages">
                        <el-pagination
                            style="text-align: right"
                            background
                            hide-on-single-page
                            @current-change="handleCurrentChange"
                            :current-page="pager.index"
                            :page-size="pager.pageSize"
                            layout="prev, pager, next, total"
                            :total="pager.total"
                        ></el-pagination>
                    </div>
                </div>
            </template>
        </el-main>
    </el-container>
</template>

<script>
import { showAvatar, authorLink } from "@jx3box/jx3box-common/js/utils";
// import CommentAvatar from "../comment/Avatar.vue";
import CommentInputForm from "../comment/CommentInputForm.vue";
import CommentWithReply from "../comment/CommentWithReply.vue";
import { GET, POST, DELETE, PUT, getOrderMode, setOrderMode } from "../../service/comment";
import { getConfig, getUserSkinBatch } from "../../service/cms";
import User from "@jx3box/jx3box-common/js/user";
import i18nMixin from "../../i18n/mixin";
const COMMENT_SKIN_TYPE = "comment";
const COMMENT_SKIN_SUBTYPE = "pc_comment";
export default {
    name: "CommentComp",
    mixins: [i18nMixin],
    props: {
        id: {
            type: [Number, String],
            default: 0,
        },
        category: {
            type: String,
            default: "",
        },
        normal: {
            type: Boolean,
            default: true,
        },
        order: {
            type: String,
            default: "",
        },
        supportVideo: {
            type: Boolean,
            default: false,
        },
    },
    components: {
        // CommentAvatar,
        CommentWithReply,
        CommentInputForm,
    },
    data: function () {
        return {
            baseAPI: "",
            commentPower: {
                allow: false,
                uid: -1,
            },
            commentList: [],
            pager: {
                index: 1,
                pageSize: 10,
                pageTotal: 1,
                total: 0,
            },
            isDesc: "DESC",
            orderByLikes: false,
            openWhiteList: false,
            loading: false,
            commentSkins: {},

            showMask: false,
        };
    },
    computed: {
        isNormal: function () {
            return this.normal === undefined || this.normal;
        },
    },
    methods: {
        changeOrder() {
            this.reloadCommentList(this.pager.index);
            setOrderMode(this.isDesc ? "DESC" : "ASC");
        },
        changeOrderByLikes() {
            this.reloadCommentList(this.pager.index);
            // setOrderMode(this.orderByLikes ? false : true);
        },
        setTopComment(id, setTop) {
            const action = setTop ? "set" : "cancel";
            PUT(`${this.baseAPI}/comment/${id}/top/${action}`)
                .then(() => {
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        changeWhiteList() {
            PUT(`${this.baseAPI}/meta/white-list/${this.openWhiteList ? "open" : "close"}`)
                .then(() => {
                    return this.reloadPower();
                })
                .then(() => {
                    this.commentPower.is_white = this.openWhiteList;
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        setLikeComment(id, isLike) {
            var action = isLike ? "like" : "unlike";
            PUT(`${this.baseAPI}/comment/${id}/${action}`)
                .then(() => {
                    //  this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        setStarComment(id, setStar) {
            const action = setStar ? "set" : "cancel";
            PUT(`${this.baseAPI}/comment/${id}/star/${action}`)
                .then(() => {
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        setWhiteComment(id, setWhite) {
            // 设置某个评论为精选
            var action = setWhite ? "add" : "remove";
            PUT(`${this.baseAPI}/comment/${id}/white-list/${action}`)
                .then(() => {
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        deleteComment(id) {
            DELETE(`${this.baseAPI}/comment/${id}`)
                .then(() => {
                    this.$notify({
                        title: "",
                        message: this.$jx3boxT("jx3boxUi.comment.deleteSuccess", "删除成功!"),
                        type: "success",
                        duration: 3000,
                        position: "bottom-right",
                    });
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        hideComment(id) {
            PUT(`${this.baseAPI}/comment/${id}/hide`)
                .then(() => {
                    this.$notify({
                        title: "",
                        message: this.$jx3boxT("jx3boxUi.comment.actionSuccess", "操作成功!"),
                        type: "success",
                        duration: 3000,
                        position: "bottom-right",
                    });
                    this.reloadCommentList(this.pager.index);
                })
                .catch(() => {});
        },
        reloadCommentList(index, afterSubmit = false) {
            this.loading = true;
            let orderQuery = {};
            if (this.isDesc === "DESC") {
                orderQuery["desc"] = true;
            }
            orderQuery["orderby_likes"] = this.orderByLikes;
            return GET(`${this.baseAPI}/comment/page/${index}`, orderQuery, {
                errorMessage: afterSubmit
                    ? this.$jx3boxT(
                          "jx3boxUi.comment.refreshAfterSubmitFailed",
                          "评论已提交，列表刷新失败，请刷新页面查看，无需重复提交。"
                      )
                    : undefined,
            })
                .then((resp) => {
                    this.commentList = resp.data || [];
                    this.pager = resp.page;
                    this.loadCommentSkins(this.commentList);
                })
                .catch(() => {})
                .finally(() => {
                    this.loading = false;
                });
        },
        handleCurrentChange(gotoIndex) {
            this.reloadCommentList(gotoIndex);
        },
        userSubmitInputForm(data, clearSubmittedContent, onSettled) {
            if (this.showMask) {
                onSettled?.();
                return Promise.resolve();
            }
            return POST(`${this.baseAPI}/comment`, null, data)
                .then(() => {
                    this.$notify({
                        title: "",
                        message: this.$jx3boxT("jx3boxUi.comment.commentSuccess", "评论成功!"),
                        type: "success",
                        duration: 3000,
                        position: "bottom-right",
                    });
                    if (typeof clearSubmittedContent === "function") {
                        clearSubmittedContent();
                    }
                    // 位于第一页时才去更新数据,否则没必要,等用户自己触发
                    if (this.pager.index == 1) {
                        return this.reloadCommentList(this.pager.index, true);
                    }
                })
                .catch((err) => {
                    console.warn("[Comment] Failed to submit comment:", err);
                })
                .finally(() => {
                    if (typeof onSettled === "function") onSettled();
                });
        },
        profileLink: function (uid) {
            return authorLink(uid);
        },
        showAvatar: function (val) {
            return showAvatar(val, 144);
        },
        collectCommentUserIds(list = []) {
            return Array.from(
                new Set(
                    list
                        .map((item) => Number(item?.userId || 0))
                        .filter((uid) => Number.isInteger(uid) && uid > 0)
                )
            );
        },
        selectCommentSkin(records = []) {
            const skins = records.flatMap((record) => (Array.isArray(record?.skins) ? record.skins : []));
            return (
                skins.find((item) => item?.theme === "all" && item?.image) ||
                skins.find((item) => !item?.theme && item?.image) ||
                skins.find((item) => item?.image) ||
                null
            );
        },
        loadCommentSkins(list = []) {
            const userIds = this.collectCommentUserIds(list);
            if (!userIds.length) {
                this.commentSkins = {};
                return;
            }

            getUserSkinBatch({
                user_ids: userIds.join(","),
                type: COMMENT_SKIN_TYPE,
                subtype: COMMENT_SKIN_SUBTYPE,
            })
                .then((res) => {
                    const data = res?.data?.data || {};
                    this.commentSkins = userIds.reduce((acc, uid) => {
                        const records = data[uid] || data[String(uid)] || [];
                        acc[uid] = this.selectCommentSkin(records);
                        return acc;
                    }, {});
                })
                .catch(() => {
                    this.commentSkins = {};
                });
        },
        reloadPower() {
            GET(`${this.baseAPI}/i-am-author`)
                .then((power) => {
                    this.commentPower = power;
                    this.openWhiteList = power.is_white;
                })
                .catch(() => {});
        },
    },
    created() {
        this.baseAPI = `/api/next2/comment/${this.category}/article/${this.id}`;
    },
    mounted() {
        getOrderMode()
            .then((mode) => {
                this.isDesc = mode;
            })
            .then(() => {
                GET(`${this.baseAPI}/i-am-author`)
                    .then((power) => {
                        this.commentPower = power;
                    })
                    .catch(() => {});
            })
            .finally(() => {
                this.reloadCommentList(1);
            });

        getConfig({
            key: "comment_strict",
        })
            .then((res) => {
                if (Number(res?.val) === 1 && User.isLogin()) {
                    this.showMask = Number(User.getInfo()?.group ?? 0) < 16;
                }
            })
            .catch((err) => {
                console.warn("[Comment] Failed to load comment_strict config:", err);
            });
    },
};
</script>

<style lang="less">
/* src/single/Comment.vue */
.c-comment {
    font-size: 14px;
    .el-link {
        vertical-align: baseline !important;
    }
    .el-icon-circle-close {
        color: #fff !important;
    }
}
.c-comment-mask {
    .u-mask {
        display: block;
        font-size: 13px;
    }
}
.u-uploader {
    margin-top: 10px;
}
.c-comment .el-main {
    padding: 0;
}
.c-comment-box {
    margin: 12px 0;
    border-bottom: 1px solid #eee;
    textarea {
        font-family: inherit;
    }
    .u-publish {
        float: right;
        margin-top: 10px;
    }

    .el-form-item__content {
        flex-direction: column;
        align-items: flex-start;
    }

    .u-toolbar {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        width: 100%;
    }
}

.c-comment-tools {
    display: flex;
    align-items: center;
    overflow: hidden;
    height: 48px;

    .u-upload-icon {
        font-size: 24px;
        cursor: pointer;
        margin-right: 10px;
        // margin-left: 10px;
        color: #555;
        .pr;top:-1px;

        &:hover {
            color: var(--el-color-primary);
        }
    }
    .c-jx3box-emotion {
        margin: 0;
        position: relative;
    }
    .c-comment-emotion {
        overflow: hidden;
    }
}

.c-comment-list {
    padding: 10px 0;
    margin-bottom: 10px;
    border-bottom: 1px solid #eee;
    display: flex;
}

.c-comment-pages {
    *zoom: 1;
    &:after {
        content: "";
        display: table;
        clear: both;
    }
    .u-quickreply {
        float: left;
        input {
            width: 360px;
        }
    }
    .u-pages {
        float: right;
    }
}
@media screen and (max-width: 1024px) {
    .c-comment-pages {
        .u-quickreply {
            float: none;
        }
        .u-form {
            display: flex;
        }
        .u-input {
            flex-grow: 1;
            .el-form-item__content {
                display: block;
            }
            input {
                width: 100%;
            }
        }
        /* .u-btn {
        } */
    }
}
.c-comment-panel {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background-color: #fafbfc;
    padding: 8px 10px;
    border-radius: 3px;
    border: 1px solid #eee;
    margin: 10px 0;
    .u-label {
        color: #666;
        margin-right: 10px;
    }
    b {
        color: #0366d6;
    }
    .u-order{
        .flex;
        align-items: center;
    }
}
.c-comment-emotion {
    max-height: 168px;
    overflow: auto;
}
.c-comment-panel-likes {
    margin-left: 10px;
}
.c-comment-alert {
    color: #e6a23c;
    margin-left: 10px;
    font-size: 12px;
}
@media screen and (max-width: 720px) {
    .c-comment-panel {
        .u-op {
            display: none;
        }
    }
}
</style>
