(function () {
    "use strict";

    const SELECTED_TITLE =
        "#conversations-list-0 .conversation.selected .conversation-title";
    const UPDATE_INTERVAL = 200;

    let observer = null;
    let timer = null;
    let originalTitle = null;
    let appliedTitle = null;

    function update() {
        timer = null;
        const chatName = document.querySelector(SELECTED_TITLE)?.textContent.trim();
        if (!chatName) return;

        const title = `${chatName} / Gemini`;
        if (document.title === title) return;

        if (document.title !== appliedTitle) {
            originalTitle = document.title;
        }
        document.title = title;
        appliedTitle = title;
    }

    // 回答の生成中はDOMが変わり続けるため、一定間隔に間引く
    function scheduleUpdate() {
        timer ??= setTimeout(update, UPDATE_INTERVAL);
    }

    function start() {
        update();
        observer = new MutationObserver(scheduleUpdate);
        observer.observe(document.body, { childList: true, subtree: true });
    }

    function stop() {
        observer.disconnect();
        observer = null;
        clearTimeout(timer);
        timer = null;
        if (appliedTitle !== null && document.title === appliedTitle) {
            document.title = originalTitle;
        }
        appliedTitle = null;
    }

    globalThis.aiChatCustomizer.features.tabTitle = {
        host: "gemini.google.com",
        start,
        stop
    };
})();
