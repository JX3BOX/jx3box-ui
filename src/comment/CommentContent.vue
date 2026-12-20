<template>
    <div class="u-cmt">
        <div class="u-text" v-if="content != ''" v-html="renderContent"></div>
        <div class="u-attachements" v-if="attachments.length">
            <template v-for="url in attachments" :key="url">
                <video
                    v-if="isVideoAttachment(url)"
                    class="u-attachment-video"
                    :src="showPreview(url)"
                    playsinline
                    preload="metadata"
                    @click="openVideoPreview(url)"
                ></video>
                <el-image
                    v-else
                    :src="showAttachment(url)"
                    :preview-src-list="[showPreview(url)]"
                    lazy
                ></el-image>
            </template>
        </div>
        <el-dialog v-model="videoPreview.visible" class="u-comment-video-dialog" width="min(92vw, 760px)">
            <video class="u-comment-video-preview" :src="videoPreview.url" controls playsinline></video>
        </el-dialog>
        <div class="u-toolbar u-toolbar--primary">
            <div class="u-toolbar-left">
                <el-button v-if="!currentUserHadLike" link size="small" @click="doLike(true)"
                    ><img class="u-up" svg-inline src="../../assets/img/comment/heart_1.svg" alt="" />{{
                        $jx3boxT("jx3boxUi.commentContent.like", "点赞")
                    }}<span class="u-like-count">{{ likesFormat(hasLikeCount) }}</span></el-button
                >
                <el-button link size="small" v-if="currentUserHadLike" @click="doLike(false)"
                    ><img class="u-up" svg-inline src="../../assets/img/comment/heart_2.svg" alt="" />{{
                        $jx3boxT("jx3boxUi.commentContent.liked", "已赞")
                    }}<span class="u-like-count">{{ likesFormat(hasLikeCount) }}</span></el-button
                >
                <el-button link size="small" icon="ChatRound" @click="showForm = !showForm" type="primary">{{
                    $jx3boxT("jx3boxUi.commentContent.reply", "回复")
                }}</el-button>
                <el-button v-if="canDelete" link icon="Delete" size="small" @click="deleteComment()" type="danger">{{
                    $jx3boxT("jx3boxUi.commentContent.delete", "删除")
                }}</el-button>
                <el-button
                    link
                    size="small"
                    icon="Delete"
                    v-if="canHide"
                    @click="hideComment()"
                    :title="$jx3boxT('jx3boxUi.commentContent.hideTip', '拉入黑洞后，仅评论者自己独自可见')"
                    >{{ $jx3boxT("jx3boxUi.commentContent.hide", "黑洞") }}</el-button
                >
                <el-button
                    class="u-admin"
                    v-if="canSetTop"
                    link
                    icon="Top"
                    size="small"
                    @click="topComment(true)"
                    type="primary"
                    >{{ $jx3boxT("jx3boxUi.commentContent.top", "置顶") }}</el-button
                >
                <el-button
                    class="u-admin"
                    v-if="canCancelTop"
                    link
                    icon="Top"
                    size="small"
                    @click="topComment(false)"
                    type="primary"
                    >{{ $jx3boxT("jx3boxUi.commentContent.cancelTop", "取消置顶") }}</el-button
                >
                <el-button
                    class="u-admin"
                    v-if="canSetStar"
                    link
                    icon="Star"
                    size="small"
                    @click="starComment(true)"
                    type="primary"
                    >{{ $jx3boxT("jx3boxUi.commentContent.star", "加精") }}</el-button
                >
                <el-button
                    class="u-admin"
                    v-if="canCancelStar"
                    link
                    icon="StarFilled"
                    size="small"
                    @click="starComment(false)"
                    type="primary"
                    >{{ $jx3boxT("jx3boxUi.commentContent.cancelStar", "取消加精") }}</el-button
                >
                <time class="u-date">
                    <i class="Clock"></i>
                    {{ dataFormat(date) }}
                </time>
            </div>
            <div class="u-toolbar-right">
                <el-button
                    class="u-admin u-filter"
                    v-if="canAddWhite"
                    link
                    icon="View"
                    size="small"
                    @click="setWhiteComment(true)"
                >
                    {{ $jx3boxT("jx3boxUi.commentContent.show", "显示") }}</el-button
                >
                <el-button
                    class="u-admin u-filter"
                    v-if="canRemoveWhite"
                    link
                    icon="Hide"
                    size="small"
                    @click="setWhiteComment(false)"
                    >{{ $jx3boxT("jx3boxUi.commentContent.hidden", "隐藏") }}</el-button
                >
            </div>
        </div>
        <el-form v-if="showForm" ref="form" :model="newComment" class="c-comment-subbox">
            <div class="u-mask">
                {{ $jx3boxT("jx3boxUi.commentInputForm.authMaskPrefix", "参与评论，需先进行")
                }}<a href="/dashboard/auth" target="_blank" class="u-link">{{
                    $jx3boxT("jx3boxUi.commentInputForm.authLink", "账号认证")
                }}</a
                >{{ $jx3boxT("jx3boxUi.commentInputForm.authMaskSuffix", "。") }}
            </div>
            <el-form-item>
                <el-input
                    type="textarea"
                    v-model="newComment.content"
                    :placeholder="$jx3boxT('jx3boxUi.commentContent.placeholder', '参与评论...')"
                    :id="'id' + inputId"
                ></el-input>
            </el-form-item>
            <el-form-item class="c-comment-tool-box">
                <div class="c-comment-tools">
                    <el-icon class="u-upload-icon" @click="showUploader = !showUploader"><Picture /></el-icon>
                    <Emotion class="c-comment-emotion" @selected="handleEmotionSelected" type="pop" :max="6"></Emotion>
                </div>
                <Uploader
                    v-if="showUploader"
                    ref="uploader"
                    :support-video="supportVideo"
                    @onFinish="attachmentUploadFinish"
                    @onError="attachmentUplodError"
                />
            </el-form-item>
            <el-form-item>
                <el-button size="small" type="primary" @click="submit()" :disabled="disableSubmitBtn">{{
                    $jx3boxT("jx3boxUi.commentContent.submit", "提交")
                }}</el-button>
                <el-button size="small" link @click="showForm = false" type="primary">{{
                    $jx3boxT("jx3boxUi.commentContent.collapse", "收起")
                }}</el-button>
            </el-form-item>
        </el-form>
    </div>
</template>

<script>
import Uploader from "./Upload.vue";
import { resolveImagePath } from "@jx3box/jx3box-common/js/utils";
import { formatContent } from "../../utils/emotion";
import Emotion from "@jx3box/jx3box-emotion/src/Emotion2.vue";
import i18nMixin from "../../i18n/mixin";

const VIDEO_EXTENSIONS = ["mp4", "mov", "webm", "m4v"];

function fillZero(num) {
    return num > 9 ? num : `0${num}`;
}
export default {
    mixins: [i18nMixin],
    props: {
        content: {
            type: String,
            default: "",
        },
        date: {
            type: [String, Number, Date],
            default: "",
        },
        hasReply: {
            type: [Boolean, Number],
            default: false,
        },
        canDelete: {
            type: [Boolean, Number],
            default: false,
        },
        canSetTop: {
            type: [Boolean, Number],
            default: false,
        },
        canCancelTop: {
            type: [Boolean, Number],
            default: false,
        },
        canHide: {
            type: [Boolean, Number],
            default: false,
        },
        isLike: {
            type: [Boolean, Number],
            default: false,
        },
        likes: {
            type: Number,
            default: 0,
        },
        canSetStar: {
            type: [Boolean, Number],
            default: false,
        },
        canCancelStar: {
            type: [Boolean, Number],
            default: false,
        },
        attachments: {
            type: Array,
            default: () => [],
        },
        commentId: {
            type: [Number, String],
            default: 0,
        },
        canAddWhite: {
            type: [Boolean, Number],
            default: false,
        },
        canRemoveWhite: {
            type: [Boolean, Number],
            default: false,
        },
        supportVideo: {
            type: Boolean,
            default: false,
        },
        authMasked: {
            type: Boolean,
            default: false,
        },
    },
    components: {
        Uploader,
        Emotion,
    },
    data: function () {
        return {
            newComment: {
                content: "",
            },
            showForm: false,
            disableSubmitBtn: false,
            showUploader: false,
            inputId: "",
            previewList: [],
            currentUserHadLike: this.isLike,
            hasLikeCount: this.likes,
            videoPreview: {
                url: "",
                visible: false,
            },

            renderContent: "",
        };
    },
    mounted() {
        if (this.commentId) this.inputId = this.commentId;
    },
    computed: {
        _attachments: function () {
            return this.attachments.map((val) => {
                return resolveImagePath(val);
            });
        },
    },
    watch: {
        content: {
            handler: function (val) {
                this.formatContent(val);
            },
            immediate: true,
        },
    },
    methods: {
        doLike(setLike) {
            if (setLike === this.currentUserHadLike) {
                return;
            }
            this.currentUserHadLike = setLike;
            this.hasLikeCount = setLike ? this.hasLikeCount + 1 : this.hasLikeCount - 1;
            this.$emit("setLikeComment", setLike);
        },
        topComment(setTop) {
            this.$emit("setTopComment", setTop);
        },
        starComment(setStar) {
            this.$emit("setStarComment", setStar);
        },
        setWhiteComment(white) {
            this.$emit("setWhiteComment", white);
        },
        deleteComment() {
            this.$confirm(
                this.$jx3boxT("jx3boxUi.commentContent.confirmDelete", "确定删除该评论吗？"),
                this.$jx3boxT("jx3boxUi.common.tip", "提示"),
                {
                    confirmButtonText: this.$jx3boxT("jx3boxUi.common.confirm", "确定"),
                    cancelButtonText: this.$jx3boxT("jx3boxUi.common.cancel", "取消"),
                    type: "warning",
                }
            )
                .then(() => {
                    this.$emit("deleteComment");
                })
                .catch(() => {});
        },
        hideComment() {
            this.$confirm(
                this.$jx3boxT("jx3boxUi.commentContent.confirmHide", "确定隐藏该评论吗？"),
                this.$jx3boxT("jx3boxUi.common.tip", "提示"),
                {
                    confirmButtonText: this.$jx3boxT("jx3boxUi.common.confirm", "确定"),
                    cancelButtonText: this.$jx3boxT("jx3boxUi.common.cancel", "取消"),
                    type: "warning",
                }
            )
                .then(() => {
                    this.$emit("hide", this.commentId);
                })
                .catch(() => {});
        },
        dataFormat(str) {
            let d = new Date(str);
            return (
                d.getFullYear() +
                "-" +
                fillZero(d.getMonth() + 1) +
                "-" +
                fillZero(d.getDate()) +
                " " +
                fillZero(d.getHours()) +
                ":" +
                fillZero(d.getMinutes()) +
                ":" +
                fillZero(d.getSeconds())
            );
        },
        likesFormat(count) {
            return count > 0 ? count : "";
        },
        attachmentUploadFinish(data) {
            this.disableSubmitBtn = true;
            const submittedContent = this.newComment.content;
            this.$emit(
                "addNewReply",
                {
                    content: submittedContent,
                    attachmentList: data,
                },
                () => this.clearSubmittedContent(submittedContent),
                () => {
                    this.disableSubmitBtn = false;
                }
            );
            this.showUploader = false;
        },
        clearSubmittedContent(submittedContent) {
            if (this.newComment.content !== submittedContent) return false;
            this.newComment = {
                content: "",
            };
            return true;
        },
        attachmentUplodError() {
            this.disableSubmitBtn = false;
        },

        submit() {
            if (this.authMasked || this.disableSubmitBtn) return;
            this.disableSubmitBtn = true;
            if (this.$refs.uploader) {
                this.$refs.uploader.upload();
            } else {
                this.attachmentUploadFinish([]);
            }
        },
        hideForm() {},
        async formatContent(str) {
            this.renderContent = await formatContent(str);
        },
        async handleEmotionSelected(emotionVal) {
            const myField = document.querySelector(`#id${this.inputId}`);
            const value = emotionVal.key;
            if (myField.selectionStart || myField.selectionStart === 0) {
                let startPos = myField.selectionStart;
                let endPos = myField.selectionEnd;

                this.newComment.content =
                    myField.value.substring(0, startPos) +
                    value +
                    myField.value.substring(endPos, myField.value.length);

                await this.$nextTick();

                myField.focus();
                myField.setSelectionRange(endPos + value.length, endPos + value.length);
            } else {
                this.newComment.content = value;
            }
        },
        showPreview: function (val) {
            return resolveImagePath(val);
        },
        openVideoPreview(val) {
            this.videoPreview = {
                url: this.showPreview(val),
                visible: true,
            };
        },
        isVideoAttachment(val) {
            const cleanUrl = this.showPreview(val).split("?")[0].split("#")[0];
            const ext = cleanUrl.split(".").pop()?.toLowerCase() || "";
            return VIDEO_EXTENSIONS.includes(ext);
        },
        showAttachment: function (val) {
            if (this.isVideoAttachment(val)) return this.showPreview(val);
            return resolveImagePath(val) + "?x-oss-process=style/comment_thumb";
        },
    },
};
</script>

<style lang="less">
/* src/comment/CommentContent.vue */
.c-comment-cmt {
    //--el-color-primary:@primary;

    flex-grow: 1;
    position: relative;
    .u-toolbar {
        font-size: 12px;
        margin-top: 5px;
        color: @v4tip;
        .el-button.is-link {
            color: @v4tip;
            font-weight: normal;
            &:hover {
                color: @pink;
            }
        }
        // .el-button.is-link.u-admin{
        //     color:orange;
        // }

        .el-button + .el-button {
            margin-left: 20px;
        }

        &.u-toolbar--primary {
            display: flex;
            justify-content: space-between;

            .u-toolbar-left {
                display: flex;
                flex-wrap: wrap;
                align-items: center;
            }

            .u-toolbar-right {
                padding-right: 5px;
            }
        }

        .u-filter span {
            display: flex;
            align-items: center;
            gap: 5px;
        }
    }
    .u-date {
        display: inline-flex;
        align-items: center;
        color: #c0c4cc;
        margin-left: 20px;
        line-height: 1;
        i {
            margin-right: 5px;
        }
    }
    .u-cmt {
        padding: 10px 0;
        position: relative;
        .u-text {
            line-height: 1.715;
            img {
                vertical-align: -3px;
                display: inline-block;
            }
            white-space: pre-line;
        }
        .u-action {
            margin-top: 10px;
        }
        .u-attachements {
            margin-top: 10px;
            .el-image {
                margin-right: 20px;
            }
            .u-attachment-video {
                display: inline-block;
                width: 180px;
                height: 120px;
                max-width: 100%;
                margin-right: 20px;
                object-fit: cover;
                cursor: pointer;
                background: #000;
                vertical-align: top;
            }
        }
    }
    .u-up {
        width: 12px;
        height: 12px;
        position: relative;
        // top: 1px;
        margin-right: 4px;
    }
    .u-like-count {
        margin-left: 3px;
        // &:before {
        //     content: "(";
        // }
        // &:after {
        //     content: ")";
        // }
        color: #999;
    }
}
@media screen and (max-width: 767px) {
    .c-comment-cmt {
        .u-toolbar {
            position: static;
            margin-top: 10px;

            &.u-toolbar--primary {
                display: block !important;
            }
        }
    }
}

.u-comment-video-dialog {
    margin-top: 5vh;

    .el-dialog__body {
        max-height: calc(100vh - 120px);
        padding: 12px;
        overflow: hidden;
    }
}

.u-comment-video-preview {
    max-width: 100%;
    max-height: calc(100vh - 160px);
    display: block;
    margin: 0 auto;
    object-fit: contain;
    background: #000;
}

.c-comment-subbox {
    .pr;
    margin-top: 10px;
    .u-mask {
        .pa;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(255, 255, 255, 0.8);
        z-index: 10;
        display: none;
        text-align: center;
        align-content: center;
    }
    .u-link {
        color: @primary;
    }
    .el-form-item {
        margin-bottom: 0px;
    }
    textarea {
        font-family: inherit;
    }

    .c-comment-tool-box {
        .el-form-item__content {
            flex-direction: column;
            align-items: flex-start;
        }
    }
}
</style>
