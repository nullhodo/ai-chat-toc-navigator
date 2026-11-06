(function() {
    'use strict';

    // 目次とツールバーの要素を保持
    let tocContainer = null;
    let toolbarContainer = null;

    // アクセントカラー (Rose / Crimson)
    const ACCENT_COLOR = '#e11d48';

    // SVGアイコン定義 (emoji不使用)
    const ICONS = {
        chevronUp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>',
        chevronDown: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>',
        list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line><line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line></svg>',
        close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
        user: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
        bot: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="11" width="18" height="10" rx="2"></rect><circle cx="12" cy="5" r="2"></circle><path d="M12 7v4"></path><line x1="8" y1="16" x2="8.01" y2="16"></line><line x1="16" y1="16" x2="16.01" y2="16"></line></svg>'
    };

    // サイトごとの設定
    const siteConfigs = {
        'chatgpt.com': {
            message: 'article',
            fallbackMessage: 'article.w-full.text-token-text-primary, [data-testid^="conversation-turn-"]',
            isUser: (msg, index) => {
                if (msg.querySelector('[data-message-author-role="user"]')) return true;
                if (msg.querySelector('[data-message-author-role="assistant"]')) return false;
                return index % 2 === 0;
            },
            getText: (msg) => {
                const userEl = msg.querySelector('[data-message-author-role="user"]') || msg;
                return (userEl.textContent || '').trim().replace(/\s+/g, ' ');
            }
        },
        'gemini.google.com': {
            message: 'user-query, model-response',
            fallbackMessage: '.user-query, .model-response',
            isUser: (msg) => msg.tagName.toLowerCase() === 'user-query',
            getText: (msg) => (msg.textContent || '').trim().replace(/\s+/g, ' ')
        },
        'claude.ai': {
            message: '[data-testid="user-message"], [data-testid="chat-message"], .font-claude-message',
            fallbackMessage: '.font-user-message, .font-claude-message, div.human-message, div.assistant-message',
            isUser: (msg) => {
                if (msg.matches && (msg.matches('[data-testid="user-message"]') || msg.matches('.font-user-message') || msg.matches('.human-message'))) return true;
                if (msg.querySelector && msg.querySelector('[data-testid="user-message"]')) return true;
                return false;
            },
            getText: (msg) => (msg.textContent || '').trim().replace(/\s+/g, ' ')
        }
    };

    // 現在のホスト名から設定を取得
    const currentHost = window.location.hostname;
    const configKey = Object.keys(siteConfigs).find((key) => currentHost.includes(key));
    const config = configKey ? siteConfigs[configKey] : null;

    if (!config) return;

    // ヘッダー分の余白
    const HEADER_OFFSET = 80;

    /**
     * すべてのメッセージ要素を取得
     */
    function getAllMessages() {
        let messages = Array.from(document.querySelectorAll(config.message));
        if (messages.length === 0 && config.fallbackMessage) {
            messages = Array.from(document.querySelectorAll(config.fallbackMessage));
        }
        return messages;
    }

    /**
     * ユーザーメッセージ要素のみを取得
     */
    function getUserMessages() {
        const messages = getAllMessages();
        return messages.filter((msg, idx) => config.isUser(msg, idx));
    }

    /**
     * 指定要素へスムーズスクロール
     */
    function scrollToElement(element) {
        if (!element) return;
        element.style.scrollMarginTop = `${HEADER_OFFSET}px`;
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
     * 一つ上のセクションに戻る (user[n] -> user[n-1])
     */
    function scrollToPrevSection() {
        const userMsgs = getUserMessages();
        if (userMsgs.length === 0) return;

        const currentIdx = getCurrentSectionIndex(userMsgs);

        if (currentIdx <= 0) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            const targetIdx = currentIdx - 1;
            scrollToElement(userMsgs[targetIdx]);
        }
    }

    /**
     * 一つ下のセクションに進む (user[n] -> user[n+1])
     */
    function scrollToNextSection() {
        const userMsgs = getUserMessages();
        if (userMsgs.length === 0) return;

        const currentIdx = getCurrentSectionIndex(userMsgs);

        if (currentIdx === -1) {
            scrollToElement(userMsgs[0]);
        } else if (currentIdx >= userMsgs.length - 1) {
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        } else {
            const targetIdx = currentIdx + 1;
            scrollToElement(userMsgs[targetIdx]);
        }
    }

    /**
     * 目次の表示・非表示をトグル
     */
    function toggleTocVisibility() {
        if (tocContainer && document.body.contains(tocContainer)) {
            tocContainer.remove();
            tocContainer = null;
            updateTocButtonState(false);
        } else {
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
        if (messages.length === 0) return;

        const userMsgs = getUserMessages();
        const currentActiveIdx = getCurrentSectionIndex(userMsgs);

        tocContainer = document.createElement('div');
        tocContainer.id = 'floating-ai-toc-panel';
        Object.assign(tocContainer.style, {
            position: 'fixed',
            top: '50%',
            right: '60px',
            transform: 'translateY(-50%)',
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

            const rawText = config.getText ? config.getText(msg) : msg.textContent.trim();
            const snippet = rawText.length > 20 ? rawText.slice(0, 20) + '……' : (rawText || (isUser ? `質問 ${userIndex}` : '回答'));
            const isActive = isUser && (userIndex - 1 === currentActiveIdx);

            const li = document.createElement('li');
            li.style.margin = '2px 0';

            const a = document.createElement('a');
            a.href = '#';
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
            textSpan.textContent = isUser ? `user[${userIndex}] ${snippet}` : `AI ${snippet}`;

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
                scrollToElement(msg);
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
            overflow: 'hidden'
        });

        // 1. 上へ戻るボタン (user[n] -> user[n-1])
        const btnPrev = createToolbarButton(
            ICONS.chevronUp,
            '前のセクションへ戻る (Alt+↑) [user[n-1]]',
            scrollToPrevSection
        );

        // 2. 次へ進むボタン (user[n] -> user[n+1])
        const btnNext = createToolbarButton(
            ICONS.chevronDown,
            '次のセクションへ進む (Alt+↓) [user[n+1]]',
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
        document.body.appendChild(toolbarContainer);
    }

    /**
     * キーボードショートカット・外側クリックによる制御
     */
    document.addEventListener('keydown', (e) => {
        // Escキーで目次を閉じる
        if (e.key === 'Escape' && tocContainer && document.body.contains(tocContainer)) {
            toggleTocVisibility();
            return;
        }

        // Alt + ArrowUp: 前のセクションへ
        if (e.altKey && e.key === 'ArrowUp') {
            e.preventDefault();
            scrollToPrevSection();
            return;
        }

        // Alt + ArrowDown: 次のセクションへ
        if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault();
            scrollToNextSection();
            return;
        }
    });

    document.addEventListener('pointerdown', (e) => {
        if (!tocContainer || !document.body.contains(tocContainer)) return;

        // 目次パネルまたはツールバー内のクリックは無視
        if (tocContainer.contains(e.target) || (toolbarContainer && toolbarContainer.contains(e.target))) {
            return;
        }

        toggleTocVisibility();
    });

    // 初期化処理
    if (document.body) {
        createToolbar();
    } else {
        document.addEventListener('DOMContentLoaded', createToolbar);
    }
})();
