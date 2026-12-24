(function() {
    'use strict';

    // 目次とツールバーの要素を保持
    let tocContainer = null;
    let toolbarContainer = null;

    // 停止時にイベントリスナーをまとめて解除する
    let controller = null;

    // アクセントカラー (Rose / Crimson)
    const ACCENT_COLOR = '#e11d48';

    // コンソールログ用設定
    const LOG_PREFIX = '[Floating TOC]';
    const LOG_STYLE = 'color: #e11d48; font-weight: bold;';

    function log(message, ...args) {
        console.log(`%c${LOG_PREFIX}%c ${message}`, LOG_STYLE, 'color: inherit;', ...args);
    }

    function logWarn(message, ...args) {
        console.warn(`%c${LOG_PREFIX}%c ${message}`, LOG_STYLE, 'color: #d97706; font-weight: bold;', ...args);
    }

    function logError(message, ...args) {
        console.error(`%c${LOG_PREFIX}%c ${message}`, LOG_STYLE, 'color: #dc2626; font-weight: bold;', ...args);
    }

    // SVGアイコン定義 (emoji不使用)
    const ICONS = {
        chevronUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>',
        chevronDown: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>',
        list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>',
        close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
        user: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
        bot: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8.01" y2="16"></line><line x1="16" y1="16" x2="16.01" y2="16"></line></svg>'
    };

    /**
     * テキストから不要な定型句・ラベル文字列を除去
     */
    function cleanMessageText(rawText) {
        if (!rawText) return '';
        let text = rawText;

        // 「あなたのプロンプト」を除去
        text = text.replace(/あなたのプロンプト/gi, '');

        // 先頭の「あなたが送信したメッセージ」を除去 (本文中の同じ語句は残す)
        text = text.replace(/^\s*あなたが送信したメッセージ\s*[:：]?\s*/, '');

        // 「AI xxの回答」「Geminiの回答」「モデルの回答」「ChatGPTの回答」等を除去
        text = text.replace(/(?:Gemini|モデル|ChatGPT|Claude|AI)\s*(?:の)?\s*回答/gi, '');
        text = text.replace(/^(?:AI|Gemini|ChatGPT|Claude)\s*[:：]?\s*/gi, '');

        // 余分な空白の正規化
        text = text.replace(/\s+/g, ' ').trim();
        return text;
    }

    /**
     * 要素からスクリーンリーダー用ラベル等を除去して本文テキストを抽出
     */
    function extractCleanText(element) {
        if (!element) return '';
        try {
            const clone = element.cloneNode(true);
            const unnecessary = clone.querySelectorAll('.visually-hidden, [aria-hidden="true"], h2, [data-sr-only]');
            unnecessary.forEach((el) => el.remove());
            return cleanMessageText(clone.textContent || '');
        } catch (_) {
            return cleanMessageText(element.textContent || '');
        }
    }

    // サイトごとの設定
    const siteConfigs = {
        'chatgpt.com': {
            message: 'article, [data-testid^="conversation-turn-"]',
            fallbackMessage: '.w-full.text-token-text-primary',
            isUser: (msg, index) => {
                if (msg.querySelector('[data-message-author-role="user"]')) return true;
                if (msg.querySelector('[data-message-author-role="assistant"]')) return false;
                return index % 2 === 0;
            },
            getText: (msg) => {
                const userEl = msg.querySelector('[data-message-author-role="user"]') || msg;
                return extractCleanText(userEl);
            }
        },
        'gemini.google.com': {
            message: 'user-query, model-response',
            fallbackMessage: '.user-query, .model-response',
            isUser: (msg) => msg.tagName.toLowerCase() === 'user-query',
            getText: (msg) => extractCleanText(msg)
        },
        'claude.ai': {
            message: '[data-testid="user-message"], [data-testid="chat-message"], .font-claude-message, .font-user-message',
            fallbackMessage: 'div.human-message, div.assistant-message',
            isUser: (msg) => {
                if (msg.matches && (msg.matches('[data-testid="user-message"]') || msg.matches('.font-user-message') || msg.matches('.human-message'))) return true;
                if (msg.querySelector && (msg.querySelector('[data-testid="user-message"]') || msg.querySelector('.font-user-message'))) return true;
                return false;
            },
            getText: (msg) => {
                const userEl = (msg.querySelector && msg.querySelector('[data-testid="user-message"]')) || msg;
                return extractCleanText(userEl);
            }
        }
    };

    // 現在のホスト名から設定を取得
    const currentHost = window.location.hostname;
    const configKey = Object.keys(siteConfigs).find((key) => currentHost.includes(key));
    const config = configKey ? siteConfigs[configKey] : null;

    if (!config) {
        logWarn(`対応外のホスト名です (${currentHost})`);
        return;
    }

    log(`ロード完了: host=${currentHost}, config=${configKey}`);

    // ヘッダー分の余白
    const HEADER_OFFSET = 80;

    /**
     * 要素リストから親子関係にある重複を除外 (上位コンテナを維持)
     */
    function removeDuplicateAndNested(elements) {
        if (elements.length <= 1) return elements;
        const unique = Array.from(new Set(elements));
        return unique.filter((el, i) => {
            return !unique.some((other, j) => i !== j && other.contains(el));
        });
    }

    /**
     * すべてのメッセージ要素を取得
     */
    function getAllMessages() {
        let messages = Array.from(document.querySelectorAll(config.message));
        if (messages.length === 0 && config.fallbackMessage) {
            messages = Array.from(document.querySelectorAll(config.fallbackMessage));
        }
        return removeDuplicateAndNested(messages);
    }

    /**
     * ユーザーメッセージ要素のみを取得
     */
    function getUserMessages() {
        const messages = getAllMessages();
        return messages.filter((msg, idx) => config.isUser(msg, idx));
    }

    /**
     * 要素が属するスクロールコンテナを取得
     */
    function getScrollContainer(element) {
        let parent = element ? element.parentElement : null;
        while (parent && parent !== document.body && parent !== document.documentElement) {
            const style = window.getComputedStyle(parent);
            const overflowY = style.overflowY;
            if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
                return parent;
            }
            parent = parent.parentElement;
        }
        return window;
    }

    /**
     * 指定要素へスムーズスクロール
     */
    function scrollToElement(element, label = '') {
        if (!element) return;

        element.style.scrollMarginTop = `${HEADER_OFFSET}px`;
        const container = getScrollContainer(element);
        const rectBefore = element.getBoundingClientRect();

        log(`スクロール実行 (${label}):`, {
            element,
            container: container === window ? 'window' : container,
            currentRectTop: Math.round(rectBefore.top),
            targetMargin: HEADER_OFFSET
        });

        // 両方を実行すると移動量が二重になるため、どちらか一方だけを使う
        if (container === window) {
            element.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }

        const containerRect = container.getBoundingClientRect();
        const targetScrollTop = container.scrollTop + (rectBefore.top - containerRect.top) - HEADER_OFFSET;
        container.scrollTo({
            top: Math.max(0, targetScrollTop),
            behavior: 'smooth'
        });
    }

    /**
     * 最上部へスムーズスクロール
     */
    function scrollToTop(referenceElement) {
        const container = referenceElement ? getScrollContainer(referenceElement) : getScrollContainer(document.body);
        log('最上部へスクロール:', { container: container === window ? 'window' : container });

        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (container !== window) {
            container.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    /**
     * 最下部へスムーズスクロール
     */
    function scrollToBottom(referenceElement) {
        const container = referenceElement ? getScrollContainer(referenceElement) : getScrollContainer(document.body);
        const scrollHeight = container === window ? document.documentElement.scrollHeight : container.scrollHeight;
        log('最下部へスクロール:', { container: container === window ? 'window' : container, scrollHeight });

        window.scrollTo({ top: scrollHeight, behavior: 'smooth' });
        if (container !== window) {
            container.scrollTo({ top: scrollHeight, behavior: 'smooth' });
        }
    }

    /**
     * 現在表示中のセクションインデックスを取得
     */
    function getCurrentSectionIndex(userMsgs) {
        let currentIdx = -1;
        for (let i = 0; i < userMsgs.length; i++) {
            const rect = userMsgs[i].getBoundingClientRect();
            if (rect.top <= HEADER_OFFSET + 50) {
                currentIdx = i;
            } else {
                break;
            }
        }
        return currentIdx;
    }

    /**
     * 一つ上のセクションに戻る
     */
    function scrollToPrevSection() {
        log('─── [Prev ボタン押下] ───');
        const userMsgs = getUserMessages();
        const allMsgs = getAllMessages();

        log(`メッセージ取得結果: 全体=${allMsgs.length}件, ユーザー=${userMsgs.length}件`);

        if (userMsgs.length === 0) {
            logWarn('ユーザーメッセージが0件のためスクロールできません。セレクタ設定を確認してください');
            return;
        }

        console.table(userMsgs.map((el, i) => {
            const rect = el.getBoundingClientRect();
            return {
                index: `${i + 1}`,
                top: Math.round(rect.top),
                bottom: Math.round(rect.bottom),
                text: (config.getText(el) || '').slice(0, 25)
            };
        }));

        const targetLine = HEADER_OFFSET;
        const tolerance = 25;

        // 現在表示位置より上にある直近の要素を探す
        let targetIdx = -1;
        for (let i = userMsgs.length - 1; i >= 0; i--) {
            const rect = userMsgs[i].getBoundingClientRect();
            if (rect.top < targetLine - tolerance) {
                targetIdx = i;
                break;
            }
        }

        if (targetIdx >= 0) {
            const targetEl = userMsgs[targetIdx];
            log(`移動先決定: セクション ${targetIdx + 1} (rect.top: ${Math.round(targetEl.getBoundingClientRect().top)}px)`);
            scrollToElement(targetEl, `セクション ${targetIdx + 1}`);
        } else {
            log('上にあるユーザーメッセージが存在しないため、ページの最上部へスクロールします');
            scrollToTop(userMsgs[0]);
        }
    }

    /**
     * 一つ下のセクションに進む
     */
    function scrollToNextSection() {
        log('─── [Next ボタン押下] ───');
        const userMsgs = getUserMessages();
        const allMsgs = getAllMessages();

        log(`メッセージ取得結果: 全体=${allMsgs.length}件, ユーザー=${userMsgs.length}件`);

        if (userMsgs.length === 0) {
            logWarn('ユーザーメッセージが0件のためスクロールできません。セレクタ設定を確認してください');
            return;
        }

        console.table(userMsgs.map((el, i) => {
            const rect = el.getBoundingClientRect();
            return {
                index: `${i + 1}`,
                top: Math.round(rect.top),
                bottom: Math.round(rect.bottom),
                text: (config.getText(el) || '').slice(0, 25)
            };
        }));

        const targetLine = HEADER_OFFSET;
        const tolerance = 25;

        // 現在表示位置より下にある最初の要素を探す
        let targetIdx = -1;
        for (let i = 0; i < userMsgs.length; i++) {
            const rect = userMsgs[i].getBoundingClientRect();
            if (rect.top > targetLine + tolerance) {
                targetIdx = i;
                break;
            }
        }

        if (targetIdx >= 0) {
            const targetEl = userMsgs[targetIdx];
            log(`移動先決定: セクション ${targetIdx + 1} (rect.top: ${Math.round(targetEl.getBoundingClientRect().top)}px)`);
            scrollToElement(targetEl, `セクション ${targetIdx + 1}`);
        } else {
            log('下にあるユーザーメッセージが存在しないため、ページの最下部へスクロールします');
            scrollToBottom(userMsgs[userMsgs.length - 1]);
        }
    }

    /**
     * 目次の表示・非表示をトグル
     */
    function toggleTocVisibility() {
        if (tocContainer && document.body.contains(tocContainer)) {
            log('目次パネルを閉じます');
            tocContainer.remove();
            tocContainer = null;
            updateTocButtonState(false);
        } else {
            log('目次パネルを開きます');
            createTOC();
            updateTocButtonState(true);
        }
    }

    /**
     * 目次トグルボタンの見た目を更新
     */
    function updateTocButtonState(isOpen) {
        const btnToc = document.getElementById('floating-ai-toc-toggle-btn');
        if (!btnToc) return;

        if (isOpen) {
            btnToc.dataset.active = 'true';
            btnToc.style.backgroundColor = '#f1f5f9';
            btnToc.style.color = ACCENT_COLOR;
        } else {
            delete btnToc.dataset.active;
            btnToc.style.backgroundColor = 'transparent';
            btnToc.style.color = '#475569';
        }
    }

    /**
     * 目次パネルを生成
     */
    function createTOC() {
        if (tocContainer) {
            tocContainer.remove();
            tocContainer = null;
        }

        const messages = getAllMessages();
        const userMsgs = getUserMessages();

        log(`目次生成: 全メッセージ=${messages.length}件, ユーザーメッセージ=${userMsgs.length}件`);

        if (messages.length === 0) {
            logWarn('表示できるメッセージがありません');
            return;
        }

        const currentActiveIdx = getCurrentSectionIndex(userMsgs);

        // ツールバーの現在位置に追従
        const toolbarRect = toolbarContainer ? toolbarContainer.getBoundingClientRect() : null;
        const currentTop = toolbarRect ? `${Math.round(toolbarRect.top)}px` : '50%';
        const currentTransform = toolbarRect ? 'none' : 'translateY(-50%)';

        tocContainer = document.createElement('div');
        tocContainer.id = 'floating-ai-toc-panel';
        Object.assign(tocContainer.style, {
            position: 'fixed',
            top: currentTop,
            right: '60px',
            transform: currentTransform,
            zIndex: '10000',
            width: '280px',
            maxHeight: '70vh',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            fontSize: '13px',
            color: '#1e293b'
        });

        // ヘッダー
        const header = document.createElement('div');
        Object.assign(header.style, {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 12px',
            borderBottom: '1px solid #f1f5f9',
            backgroundColor: '#fafafa'
        });

        const title = document.createElement('span');
        title.textContent = '目次';
        title.style.fontWeight = '600';
        title.style.fontSize = '12px';
        title.style.color = '#475569';

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.innerHTML = ICONS.close;
        closeBtn.title = '閉じる (Esc)';
        closeBtn.setAttribute('aria-label', '閉じる');
        Object.assign(closeBtn.style, {
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            padding: '4px',
            color: '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '4px',
            transition: 'color 0.15s'
        });
        closeBtn.addEventListener('mouseenter', () => { closeBtn.style.color = ACCENT_COLOR; });
        closeBtn.addEventListener('mouseleave', () => { closeBtn.style.color = '#94a3b8'; });
        closeBtn.addEventListener('click', toggleTocVisibility);

        header.appendChild(title);
        header.appendChild(closeBtn);
        tocContainer.appendChild(header);

        // リスト
        const ul = document.createElement('ul');
        Object.assign(ul.style, {
            listStyle: 'none',
            margin: '0',
            padding: '6px',
            overflowY: 'auto',
            scrollbarWidth: 'thin',
            scrollbarColor: '#cbd5e1 transparent'
        });

        let userIndex = 0;
        messages.forEach((msg, index) => {
            const isUser = config.isUser(msg, index);
            if (isUser) {
                userIndex++;
            }

            const rawText = config.getText ? config.getText(msg) : extractCleanText(msg);
            const cleanText = cleanMessageText(rawText);
            const snippet = cleanText.length > 22 ? cleanText.slice(0, 22) + '……' : cleanText;
            const fallbackText = isUser ? `質問 ${userIndex}` : '回答';
            const displayText = snippet || fallbackText;
            const isActive = isUser && (userIndex - 1 === currentActiveIdx);

            const li = document.createElement('li');
            li.style.margin = '2px 0';

            const a = document.createElement('a');
            a.href = '#';
            a.title = cleanText || displayText;
            Object.assign(a.style, {
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                textDecoration: 'none',
                color: isActive ? ACCENT_COLOR : (isUser ? '#1e293b' : '#64748b'),
                backgroundColor: isActive ? '#fff1f2' : 'transparent',
                borderLeft: isActive ? `2px solid ${ACCENT_COLOR}` : '2px solid transparent',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: isActive ? '500' : 'normal',
                lineHeight: '1.4',
                transition: 'background-color 0.15s, color 0.15s',
                paddingLeft: isUser ? '8px' : '20px'
            });

            const iconSpan = document.createElement('span');
            iconSpan.innerHTML = isUser ? ICONS.user : ICONS.bot;
            iconSpan.style.display = 'inline-flex';
            iconSpan.style.color = (isActive || isUser) ? ACCENT_COLOR : '#94a3b8';

            const textSpan = document.createElement('span');
            Object.assign(textSpan.style, {
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
            });

            // user[, ] や AI プレフィックスを排除し、シンプルな番号またはスニペットを表示
            textSpan.textContent = isUser ? `${userIndex}. ${displayText}` : displayText;

            a.appendChild(iconSpan);
            a.appendChild(textSpan);

            a.addEventListener('mouseenter', () => {
                a.style.backgroundColor = '#f8fafc';
                a.style.color = ACCENT_COLOR;
            });
            a.addEventListener('mouseleave', () => {
                a.style.backgroundColor = isActive ? '#fff1f2' : 'transparent';
                a.style.color = isActive ? ACCENT_COLOR : (isUser ? '#1e293b' : '#64748b');
            });

            a.addEventListener('click', (e) => {
                e.preventDefault();
                log(`目次項目クリック: ${isUser ? `質問 ${userIndex}` : '回答'}`);
                scrollToElement(msg, isUser ? `質問 ${userIndex}` : '回答');
            });

            li.appendChild(a);
            ul.appendChild(li);
        });

        tocContainer.appendChild(ul);
        document.body.appendChild(tocContainer);
    }

    /**
     * ツールバーボタンを生成
     */
    function createToolbarButton(svgIcon, title, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML = svgIcon;
        btn.title = title;
        btn.setAttribute('aria-label', title);

        Object.assign(btn.style, {
            width: '36px',
            height: '36px',
            padding: '0',
            margin: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 'none',
            backgroundColor: 'transparent',
            color: '#475569',
            cursor: 'pointer',
            transition: 'background-color 0.15s, color 0.15s',
            outline: 'none'
        });

        btn.addEventListener('mouseenter', () => {
            if (!btn.dataset.active) {
                btn.style.backgroundColor = '#f8fafc';
                btn.style.color = ACCENT_COLOR;
            }
        });

        btn.addEventListener('mouseleave', () => {
            if (!btn.dataset.active) {
                btn.style.backgroundColor = 'transparent';
                btn.style.color = '#475569';
            }
        });

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            onClick();
        });

        return btn;
    }

    /**
     * ツールバーのドラッグ移動制御
     */
    function enableToolbarDrag(toolbar) {
        let isDragging = false;
        let startY = 0;
        let startTop = 0;
        let hasMoved = false;

        toolbar.addEventListener('pointerdown', (e) => {
            isDragging = true;
            hasMoved = false;
            startY = e.clientY;
            startTop = toolbar.getBoundingClientRect().top;
        });

        // 素早い操作ではポインターが先にツールバー外へ出るため、windowで受ける
        window.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            // ツールバー外でボタンが離された場合
            if (e.buttons === 0) {
                isDragging = false;
                return;
            }
            const deltaY = e.clientY - startY;
            if (hasMoved || Math.abs(deltaY) > 4) {
                if (!hasMoved) {
                    hasMoved = true;
                    // pointerdown時にキャプチャするとclickがボタンに届かないため、ドラッグ確定後に行う
                    try { toolbar.setPointerCapture(e.pointerId); } catch (_) {}
                }
                const newTop = Math.max(20, Math.min(window.innerHeight - toolbar.offsetHeight - 20, startTop + deltaY));
                toolbar.style.top = `${newTop}px`;
                toolbar.style.transform = 'none';

                if (tocContainer) {
                    tocContainer.style.top = `${newTop}px`;
                    tocContainer.style.transform = 'none';
                }
            }
        }, { signal: controller.signal });

        const stopDrag = (e) => {
            if (!isDragging) return;
            isDragging = false;
            try { toolbar.releasePointerCapture(e.pointerId); } catch (_) {}
        };

        window.addEventListener('pointerup', stopDrag, { signal: controller.signal });
        window.addEventListener('pointercancel', stopDrag, { signal: controller.signal });

        // 移動があった場合はクリック発火を防止
        toolbar.addEventListener('click', (e) => {
            if (hasMoved) {
                e.stopPropagation();
                e.preventDefault();
                hasMoved = false;
            }
        }, true);
    }

    /**
     * フローティングツールバーを生成
     */
    function createToolbar() {
        if (toolbarContainer) return;

        toolbarContainer = document.createElement('div');
        toolbarContainer.id = 'floating-ai-toc-toolbar';
        Object.assign(toolbarContainer.style, {
            position: 'fixed',
            top: '50%',
            right: '16px',
            transform: 'translateY(-50%)',
            zIndex: '10001',
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '6px',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
            overflow: 'hidden',
            touchAction: 'none',
            userSelect: 'none'
        });

        // 1. 上へ戻るボタン
        const btnPrev = createToolbarButton(
            ICONS.chevronUp,
            '前のセクションへ戻る (Alt+↑)',
            scrollToPrevSection
        );

        // 2. 次へ進むボタン
        const btnNext = createToolbarButton(
            ICONS.chevronDown,
            '次のセクションへ進む (Alt+↓)',
            scrollToNextSection
        );

        // 3. 目次トグルボタン
        const btnToc = createToolbarButton(
            ICONS.list,
            '目次 (TOC)',
            toggleTocVisibility
        );
        btnToc.id = 'floating-ai-toc-toggle-btn';

        // ディバイダー
        btnPrev.style.borderBottom = '1px solid #f1f5f9';
        btnNext.style.borderBottom = '1px solid #f1f5f9';

        toolbarContainer.appendChild(btnPrev);
        toolbarContainer.appendChild(btnNext);
        toolbarContainer.appendChild(btnToc);

        enableToolbarDrag(toolbarContainer);

        document.body.appendChild(toolbarContainer);

        log('ツールバーを画面に追加しました');
    }

    /**
     * キーボードショートカット・外側クリックによる制御
     */
    function handleKeydown(e) {
        // Escキーで目次を閉じる
        if (e.key === 'Escape' && tocContainer && document.body.contains(tocContainer)) {
            log('ショートカット検知: Escape (目次クローズ)');
            toggleTocVisibility();
            return;
        }

        // Alt + ArrowUp: 前のセクションへ
        if (e.altKey && e.key === 'ArrowUp') {
            e.preventDefault();
            log('ショートカット検知: Alt + ArrowUp');
            scrollToPrevSection();
            return;
        }

        // Alt + ArrowDown: 次のセクションへ
        if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault();
            log('ショートカット検知: Alt + ArrowDown');
            scrollToNextSection();
            return;
        }
    }

    function handleOutsidePointerdown(e) {
        if (!tocContainer || !document.body.contains(tocContainer)) return;

        // 目次パネルまたはツールバー内のクリックは無視
        if (tocContainer.contains(e.target) || (toolbarContainer && toolbarContainer.contains(e.target))) {
            return;
        }

        log('外側クリック検知: 目次を閉じます');
        toggleTocVisibility();
    }

    function start() {
        controller = new AbortController();
        const { signal } = controller;
        document.addEventListener('keydown', handleKeydown, { signal });
        document.addEventListener('pointerdown', handleOutsidePointerdown, { signal });
        createToolbar();
    }

    function stop() {
        controller.abort();
        controller = null;
        tocContainer?.remove();
        tocContainer = null;
        toolbarContainer?.remove();
        toolbarContainer = null;
    }

    globalThis.aiChatCustomizer.features.toc = { start, stop };
})();
