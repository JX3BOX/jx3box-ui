<template>
    <aside
        class="c-sidebar-left c-sidebar m-theme"
        :class="{
            isclose: !isOpen,
            isopen: isOpen,
            'without-bread': withoutBread,
        }"
        v-if="!isApp"
        :style="decorationStyles"
    >
        <div class="c-sidebar-left-inner">
            <slot></slot>
        </div>
        <span
            class="c-sidebar-left-toggle"
            :class="!isOpen && 'close-sidebar-left'"
            @click.stop="toggleLeftSide"
            :title="isOpen ? $jx3boxT('jx3boxUi.leftSidebar.collapse', '收起侧边栏') : $jx3boxT('jx3boxUi.leftSidebar.expand', '打开侧边栏')"
        >
            <el-icon>
                <ArrowRight v-if="!isOpen" />
                <ArrowLeft v-else />
            </el-icon>
        </span>
    </aside>
</template>

<script>
import Bus from "../utils/bus";
import { isApp } from "../assets/js/app.js";
import { getDecorationV2 } from "../service/cms";
import JX3BOX from "@jx3box/jx3box-common/data/jx3box.json";
import i18nMixin from "../i18n/mixin";
const { __cdn } = JX3BOX;
const DECORATION_SIDEBAR = "decoration_sidebar_v2_";
const DECORATION_EMPTY_VALUE = "no";
const DECORATION_POSITION_MAP = {
    lt: "left top",
    ct: "center top",
    rt: "right top",
    lc: "left center",
    cc: "center center",
    rc: "right center",
    lb: "left bottom",
    cb: "center bottom",
    rb: "right bottom",
};
export default {
    name: "LeftSidebar",
    mixins: [i18nMixin],
    props: ["open", "withoutBread", "uid"],
    data: function () {
        return {
            isOpen: true,
            user_id: null,
            isApp: isApp(),
            bg: "",
            decorationPosition: "",
        };
    },
    computed: {
        stickyHeader: function () {
            return this.withoutBread;
        },
        decorationStyles() {
            return this.bg
                ? {
                      backgroundImage: `url(${this.bg})`,
                      backgroundPosition: this.decorationPosition,
                  }
                : null;
        },
    },
    watch: {
        open: function (newval) {
            this.isOpen = newval === undefined ? true : !!newval;
        },
        uid: function (newval) {
            this.user_id = newval;
            this.getDecoration();
        },
    },
    methods: {
        toggleLeftSide: function () {
            let status = !this.isOpen;
            Bus.emit("toggleLeftSide", status);
        },
        resolveDecorationDetail(decoration) {
            if (!decoration) {
                return null;
            }

            const decorations = Array.isArray(decoration.decorations) ? decoration.decorations : [];
            return decorations.find((item) => item && item.image) || null;
        },
        normalizeDecorationImage(image) {
            if (!image) {
                return "";
            }

            let url = String(image).trim();
            if (/^(https?:)?\/\//.test(url)) {
                return url;
            }

            return __cdn + url.replace(/^\/+/, "");
        },
        resolveDecorationPosition(position) {
            return DECORATION_POSITION_MAP[position] || position || "";
        },
        setDecoration(decoration) {
            const decorationDetail = this.resolveDecorationDetail(decoration);
            const image = this.normalizeDecorationImage(decorationDetail?.image);
            if (!image) {
                return false;
            }

            this.bg = image;
            this.decorationPosition = this.resolveDecorationPosition(decorationDetail.position);
            return true;
        },
        getDecoration() {
            if (!this.user_id) {
                return;
            }
            let decoration_sidebar = sessionStorage.getItem(DECORATION_SIDEBAR + this.user_id) || "";
            if (decoration_sidebar == DECORATION_EMPTY_VALUE) return;
            //已有缓存，读取解析
            if (decoration_sidebar) {
                try {
                    let sidebar = JSON.parse(decoration_sidebar);
                    if (sidebar && this.setDecoration(sidebar)) {
                        return;
                    }
                    sessionStorage.removeItem(DECORATION_SIDEBAR + this.user_id);
                } catch (err) {
                    sessionStorage.removeItem(DECORATION_SIDEBAR + this.user_id);
                }
            }
            getDecorationV2({ using: 1, user_id: this.user_id, type: "sidebar", subtype: "pc_sidebar" }).then((data) => {
                let res = data.data.data || [];
                let sidebar = res.find((item) => item.type == "sidebar" && this.resolveDecorationDetail(item));
                if (sidebar && this.setDecoration(sidebar)) {
                    sessionStorage.setItem(DECORATION_SIDEBAR + this.user_id, JSON.stringify(sidebar));
                    return;
                }

                //空 则为无主题，不再加载接口，界面设No
                sessionStorage.setItem(DECORATION_SIDEBAR + this.user_id, DECORATION_EMPTY_VALUE);
            });
        },
    },
    beforeUnmount() {
        if (this.__toggleLeftSideHandler) {
            Bus.off("toggleLeftSide", this.__toggleLeftSideHandler);
            this.__toggleLeftSideHandler = null;
        }
        if (this.__docClickHandler) {
            document.removeEventListener("click", this.__docClickHandler);
            this.__docClickHandler = null;
        }
    },
    mounted: function () {
        this.__toggleLeftSideHandler = (data) => {
            this.isOpen = data;
        };
        Bus.on("toggleLeftSide", this.__toggleLeftSideHandler);

        if (window.innerWidth < 1200) {
            this.isOpen = false;

            this.__docClickHandler = (event) => {
                // 只在点击侧边栏外部时收起，避免展开按钮的冒泡点击立即将其关闭。
                if (this.$el.contains(event.target)) {
                    return;
                }
                Bus.emit("toggleLeftSide", false);
            };
            document.addEventListener("click", this.__docClickHandler);
        }
    },
    created: function () {
        this.isOpen = this.open === undefined ? true : this.open;
        this.user_id = this.uid;
        this.getDecoration();
    },
};
</script>

<style lang="less">
/* src/LeftSidebar.vue */
@import "../assets/css/common/left-sidebar.less";
// 虚拟装扮主题
.m-theme {
    // background: url(../assets/testbg.png) no-repeat;
    background-repeat: no-repeat;
    background-size: contain;
    background-position: top right;
}
</style>
