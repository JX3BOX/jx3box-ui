<template>
    <el-form ref="form" class="c-comment-subbox">
        <div class="u-mask">
            {{ $jx3boxT("jx3boxUi.commentInputForm.authMaskPrefix", "参与评论，需先进行")
            }}<a href="/dashboard/auth" target="_blank" class="u-link">{{
                $jx3boxT("jx3boxUi.commentInputForm.authLink", "账号认证")
            }}</a
            >{{ $jx3boxT("jx3boxUi.commentInputForm.authMaskSuffix", "。") }}
        </div>
        <div class="u-subbox-label">
            {{ $jx3boxT("jx3boxUi.replyForReply.reply", "回复") }}
            <el-link type="primary" target="_blank" :href="userHref"
                >＠{{ username }}</el-link
            >
            ：
        </div>
        <el-form-item>
            <el-input
                type="textarea"
                v-model="content"
                :id="'id' + inputId"
                :placeholder="$jx3boxT('jx3boxUi.replyForReply.placeholder', '输入回复...')"
            ></el-input>
        </el-form-item>
        <el-form-item>
            <div class="c-comment-tools">
                <el-icon class="u-upload-icon" @click="showUploader = !showUploader"><Picture /></el-icon>
                <Emotion
                   class="c-comment-emotion"
                   @selected="handleEmotionSelected"
                   type="pop"
                   :max="6">
                </Emotion>
            </div>
            <Uploader
                v-if="showUploader"
                ref="uploader"
                :support-video="supportVideo"
                @onFinish="attachmentUploadFinish"
                @onError="attachmentUploadError"
            />
        </el-form-item>
        <el-form-item>
            <el-button
                size="small"
                type="primary"
                @click="submitReply"
                :disabled="disableSubmitBtn"
                >{{ $jx3boxT("jx3boxUi.replyForReply.submit", "提交") }}</el-button
            >
            <el-button size="small" link @click="hideForm()"
                >{{ $jx3boxT("jx3boxUi.replyForReply.collapse", "收起") }}</el-button
            >
        </el-form-item>
    </el-form>
</template>

<script>
import Uploader from "./Upload.vue";
import Emotion from "@jx3box/jx3box-emotion/src/Emotion2.vue";
import i18nMixin from "../../i18n/mixin";
export default {
    mixins: [i18nMixin],
    props: {
        username: {
            type: String,
            default: "",
        },
        userHref: {
            type: String,
            default: "",
        },
        currentId: {
            type: [Number, String],
            default: 0,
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
    data: function () {
        return {
            content: "",
            showUploader: false,
            disableSubmitBtn: false,
            inputId: "",
        };
    },
    components: {
        Uploader,
        Emotion,
    },
    mounted() {
        if (this.currentId) this.inputId = this.currentId;
    },
    methods: {
        submitReply() {
            if (this.authMasked || this.disableSubmitBtn) return;
            this.disableSubmitBtn = true;
            if (this.$refs.uploader) {
                this.$refs.uploader.upload();
            } else {
                this.attachmentUploadFinish([]);
            }
        },
        hideForm() {
            this.$emit("hideForm");
        },
        attachmentUploadFinish(data) {
            this.disableSubmitBtn = true;
            const submittedContent = this.content;
            this.$emit(
                "doReply",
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
            if (this.content !== submittedContent) return false;
            this.content = "";
            return true;
        },
        attachmentUploadError() {
            this.disableSubmitBtn = false;
        },
        async handleEmotionSelected(emotion) {
            const myField = document.querySelector(`#id${this.inputId}`);
            const value = emotion.key;
            if (myField.selectionStart || myField.selectionStart === 0) {
                let startPos = myField.selectionStart;
                let endPos = myField.selectionEnd;

                this.content =
                    myField.value.substring(0, startPos) +
                    value +
                    myField.value.substring(endPos, myField.value.length);

                await this.$nextTick();

                myField.focus();
                myField.setSelectionRange(
                    endPos + value.length,
                    endPos + value.length
                );
            } else {
                this.content = value;
            }
        },
    },
};
</script>

<style lang="less">
/* src/comment/ReplyForReply.vue */
.c-comment {
    .u-subbox-label {
        margin-bottom: 10px;
    }
}
.c-comment-subbox {
    .pr;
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
}
</style>
