(function () {
  var cardsWrap = document.getElementById('cards');
  var input = document.getElementById('searchInput');
  var clearBtn = document.getElementById('clearBtn');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var countLabel = document.getElementById('countLabel');
  var emptyState = document.getElementById('emptyState');
  var emptyTitle = document.getElementById('emptyTitle');
  var resetBtn = document.getElementById('resetBtn');
  var loadError = document.getElementById('loadError');

  var tabsBar = document.getElementById('mainTabs');
  var tabBtns = Array.prototype.slice.call(document.querySelectorAll('.main-tab'));
  var panelItems = document.getElementById('panelItems');
  var panelSets = document.getElementById('panelSets');
  var panelDream = document.getElementById('panelDream');
  var setCardsWrap = document.getElementById('setCards');
  var setCountLabel = document.getElementById('setCountLabel');
  var episodesWrap = document.getElementById('episodes');
  var episodeCountLabel = document.getElementById('episodeCountLabel');
  var latestTrack = document.getElementById('latestTrack');
  var latestMore = document.getElementById('latestMore');

  var linksModal = document.getElementById('linksModal');
  var linksModalTitle = document.getElementById('linksModalTitle');
  var linksModalSub = document.getElementById('linksModalSub');
  var linksModalList = document.getElementById('linksModalList');
  var linksModalClose = document.getElementById('linksModalClose');
  var linksModalDone = document.getElementById('linksModalDone');
  var linksModalCopy = document.getElementById('linksModalCopy');

  var cards = [];
  var sets = [];
  var episodes = [];
  var activeCat = 'all';
  var activeTab = 'items';
  var currentModalCopyText = '';

  var LATEST_SET_LIMIT = 2;
  var panels = { items: panelItems, sets: panelSets, dream: panelDream };
  var HASH_BY_TAB = { items: '', sets: '#sets', dream: '#dream' };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function storeMark(store) {
    if (store === '쿠팡') return '쿠';
    if (store === '오늘의집') return '오';
    if (store === '네이버') return 'N';
    return String(store || '?').charAt(0);
  }

  function cardOrder(ep) {
    if (typeof ep.sort === 'number') return ep.sort;
    var match = String(ep.id || '').match(/(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  function sortedCopy(list) {
    return (Array.isArray(list) ? list : []).slice().sort(function (a, b) {
      return cardOrder(b) - cardOrder(a);
    });
  }

  /**
   * 방어적 가격 파서:
   * - 숫자(priceNum 또는 price가 유한한 0 이상 숫자) 또는
   *   정확한 원화 표기 문자열("67,000원", "218,000원~", "67000" 등)만 숫자로 인정
   * - 비어있거나 null/undefined/NaN/음수/"20만 원대" 같은 비정확·비숫자 값은 null 반환
   */
  function parseNumericPrice(item) {
    if (!item || typeof item !== 'object') return null;

    if (typeof item.priceNum === 'number' && Number.isFinite(item.priceNum) && item.priceNum >= 0) {
      return Math.round(item.priceNum);
    }

    var raw = item.price;
    if (typeof raw === 'number') {
      return Number.isFinite(raw) && raw >= 0 ? Math.round(raw) : null;
    }

    if (typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed) return null;

    var match = trimmed.match(/^(\d{1,3}(?:,\d{3})+|\d+)\s*원?\s*~?$/);
    if (!match) return null;

    var num = Number(match[1].replace(/,/g, ''));
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  function formatWon(amount) {
    var safe = typeof amount === 'number' && Number.isFinite(amount) && amount >= 0
      ? Math.round(amount)
      : 0;
    return safe.toLocaleString('ko-KR') + '원';
  }

  function formatItemPriceDisplay(item, parsedPrice) {
    if (parsedPrice !== null) {
      if (typeof item.price === 'string' && item.price.trim()) {
        return item.price.trim();
      }
      return formatWon(parsedPrice);
    }
    var rawText = typeof item.price === 'string' ? item.price.trim() : '';
    if (rawText && rawText.toLowerCase() !== 'nan' && rawText !== '가격 확인 필요') {
      return '가격 확인 필요 (' + rawText + ')';
    }
    return '가격 확인 필요';
  }

  // ===== 단품 템 렌더링 및 검색/필터 =====
  function renderSingleItems(list) {
    cardsWrap.innerHTML = '';
    var sorted = (Array.isArray(list) ? list : []).slice().sort(function (a, b) {
      return Number(b.num || 0) - Number(a.num || 0);
    });

    cards = sorted.map(function (item) {
      var card = el('a', 'item-card');
      card.setAttribute('data-num', String(item.num));
      card.setAttribute('data-cat', item.category || '');
      card.href = item.url || '#';
      card.target = '_blank';
      card.rel = 'noopener noreferrer';

      var top = el('div', 'item-top');
      var img = el('img', 'thumb');
      img.src = item.thumb || '';
      img.alt = item.alt || item.title || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      top.appendChild(img);

      var meta = el('div', 'meta');
      var badgeRow = el('div', 'badge-row');
      if (item.badge) badgeRow.appendChild(el('span', 'badge new', item.badge));
      if (item.store) badgeRow.appendChild(el('span', 'badge', item.store));
      meta.appendChild(badgeRow);

      meta.appendChild(el('h2', 'title', item.title || ''));
      meta.appendChild(el('p', 'desc', item.desc || ''));
      top.appendChild(meta);
      card.appendChild(top);

      var ctaRow = el('div', 'cta-row');
      ctaRow.appendChild(el('span', 'price', item.price || '가격 확인 필요'));
      ctaRow.appendChild(el('span', 'cta-btn', item.ctaLabel || '최저가 보러가기 →'));
      card.appendChild(ctaRow);

      card._num = Number(item.num);
      card._text = ((card.textContent || '') + ' ' + (img.alt || ''))
        .replace(/\s+/g, ' ')
        .toLowerCase();

      cardsWrap.appendChild(card);
      return card;
    });
  }

  function parseQuery(raw) {
    var q = (raw || '').trim().toLowerCase();
    var numMatch = q.match(/^#?\s*(\d+)\s*번?$/);
    return {
      q: q,
      num: numMatch ? Number(numMatch[1]) : null,
      numText: numMatch ? String(Number(numMatch[1])) : '',
      tokens: q ? q.split(/\s+/).filter(Boolean) : []
    };
  }

  function render() {
    var parsed = parseQuery(input.value);
    var hasQuery = parsed.q.length > 0;
    var catCards = cards.filter(function (card) {
      return activeCat === 'all' || card.getAttribute('data-cat') === activeCat;
    });
    var visible;

    if (!hasQuery) {
      visible = catCards;
    } else if (parsed.num !== null) {
      var exact = catCards.filter(function (card) { return card._num === parsed.num; });
      if (exact.length) {
        visible = exact;
      } else {
        visible = catCards.filter(function (card) { return card._text.indexOf(parsed.numText) !== -1; });
      }
    } else {
      visible = catCards.filter(function (card) {
        return parsed.tokens.every(function (token) { return card._text.indexOf(token) !== -1; });
      });
    }

    var shown = 0;
    cards.forEach(function (card) {
      var show = visible.indexOf(card) !== -1;
      card.hidden = !show;
      if (show) shown += 1;
    });

    countLabel.textContent = hasQuery
      ? '검색 결과 ' + shown + '개'
      : '총 ' + shown + '개';
    clearBtn.hidden = !hasQuery;

    if (shown === 0) {
      emptyTitle.textContent = hasQuery
        ? '“' + input.value.trim() + '” 검색 결과가 없어요'
        : '이 카테고리에는 상품이 없어요';
      emptyState.hidden = false;
    } else {
      emptyState.hidden = true;
    }
  }

  function setCategory(cat) {
    activeCat = cat;
    chips.forEach(function (chip) {
      var on = chip.getAttribute('data-cat') === cat;
      chip.classList.toggle('active', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    render();
  }

  function resetAll() {
    input.value = '';
    setCategory('all');
  }

  // ===== 선택한 가구 최저가 링크 모아보기 모달 =====
  function openLinksModal(ep, selectedEntries, totalWon, excludedCount) {
    if (!linksModal) return;

    linksModalTitle.textContent = (ep.episode ? ep.episode + ' · ' : '') + '선택한 가구 최저가 링크';
    var subParts = ['선택 ' + selectedEntries.length + '개', '예상 합계 ' + formatWon(totalWon)];
    if (excludedCount > 0) {
      subParts.push('가격 확인 필요 ' + excludedCount + '개 제외');
    }
    linksModalSub.textContent = subParts.join(' · ');

    linksModalList.innerHTML = '';
    var copyLines = [
      '[탁스픽 ' + (ep.episode || '') + ' ' + (ep.title || '') + ']',
      '선택 ' + selectedEntries.length + '개 · 예상 합계 ' + formatWon(totalWon) + ' (최소 옵션 기준 · 배송비 별도)',
      ''
    ];

    selectedEntries.forEach(function (entry) {
      var item = entry.item;
      var priceText = formatItemPriceDisplay(item, entry.price);

      var li = document.createElement('li');
      var link = el('a', 'links-sheet-item');
      link.href = item.url || '#';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';

      if (item.thumb) {
        var thumb = el('img', 'links-sheet-thumb');
        thumb.src = item.thumb;
        thumb.alt = (item.name || '') + ' 상품 사진';
        thumb.loading = 'lazy';
        link.appendChild(thumb);
      } else {
        var ph = el('span', 'links-sheet-thumb ph', storeMark(item.store));
        ph.setAttribute('aria-hidden', 'true');
        link.appendChild(ph);
      }

      var info = el('span', 'links-sheet-info');
      info.appendChild(el('span', 'links-sheet-name', entry.index + '. ' + (item.name || '')));
      info.appendChild(el('span', 'links-sheet-meta', (item.store || '') + ' · ' + priceText));
      link.appendChild(info);

      link.appendChild(el('span', 'links-sheet-go', '보러가기 →'));
      li.appendChild(link);
      linksModalList.appendChild(li);

      copyLines.push(entry.index + '. ' + (item.name || '') + ' (' + priceText + ')');
      if (item.url) copyLines.push(item.url);
    });

    currentModalCopyText = copyLines.join('\n');
    linksModalCopy.textContent = '링크 목록 복사';
    linksModal.hidden = false;
    document.body.classList.add('modal-open');
    linksModalClose.focus();
  }

  function closeLinksModal() {
    if (!linksModal || linksModal.hidden) return;
    linksModal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  if (linksModalClose) linksModalClose.addEventListener('click', closeLinksModal);
  if (linksModalDone) linksModalDone.addEventListener('click', closeLinksModal);
  if (linksModal) {
    linksModal.addEventListener('click', function (event) {
      if (event.target === linksModal) closeLinksModal();
    });
  }
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && linksModal && !linksModal.hidden) {
      closeLinksModal();
    }
  });
  if (linksModalCopy) {
    linksModalCopy.addEventListener('click', function () {
      if (!currentModalCopyText) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(currentModalCopyText).then(function () {
          linksModalCopy.textContent = '복사 완료!';
          setTimeout(function () { linksModalCopy.textContent = '링크 목록 복사'; }, 1800);
        }).catch(function () {
          linksModalCopy.textContent = '복사 실패';
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = currentModalCopyText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          linksModalCopy.textContent = '복사 완료!';
          setTimeout(function () { linksModalCopy.textContent = '링크 목록 복사'; }, 1800);
        } catch (err) {
          linksModalCopy.textContent = '복사 실패';
        }
        document.body.removeChild(ta);
      }
    });
  }

  // ===== 세트 템 · 꿈꾸는 집 공용 아코디언 카드 렌더러 =====
  function renderCollection(list, wrapper, options) {
    var enableCalculator = Boolean(options && options.enableCalculator);
    wrapper.innerHTML = '';

    list.forEach(function (ep) {
      var epItems = Array.isArray(ep.items) ? ep.items : [];
      var card = el('article', 'ep-card');
      card.id = ep.id;
      card.setAttribute('data-episode', ep.id);

      var head = el('button', 'ep-head');
      head.type = 'button';
      head.setAttribute('aria-expanded', 'false');
      head.setAttribute('aria-controls', ep.id + '-body');

      if (ep.cover) {
        var cover = el('img', 'ep-cover');
        cover.src = ep.cover;
        cover.alt = (ep.episode ? ep.episode + ' ' : '') + (ep.title || '') + ' 대표 이미지';
        cover.loading = 'lazy';
        head.appendChild(cover);
      }

      var headMain = el('span', 'ep-head-main');
      headMain.appendChild(el('span', 'ep-kicker', ep.badge || ''));
      headMain.appendChild(el('span', 'ep-name', (ep.episode ? ep.episode + ' ' : '') + (ep.title || '')));
      headMain.appendChild(el('span', 'ep-hint', '아이템 ' + epItems.length + '종 정리'));
      head.appendChild(headMain);

      var chevron = el('span', 'ep-chevron');
      chevron.setAttribute('aria-hidden', 'true');
      chevron.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';
      head.appendChild(chevron);

      var body = el('div', 'ep-body');
      body.id = ep.id + '-body';
      body.hidden = true;

      // 계산기 상태 (꿈꾸는 집 탭 전용)
      var calcState = null;
      if (enableCalculator) {
        var budgetBox = el('div', 'budget-box');
        budgetBox.setAttribute('data-budget-box', ep.id);

        var budgetTop = el('div', 'budget-top');
        budgetTop.appendChild(el('span', 'budget-label', '실시간 예상 총예산'));

        var budgetControls = el('div', 'budget-controls');
        var budgetCount = el('span', 'budget-count', '');
        var toggleAllBtn = el('button', 'budget-toggle-all', '전체 해제');
        toggleAllBtn.type = 'button';
        budgetControls.appendChild(budgetCount);
        budgetControls.appendChild(toggleAllBtn);
        budgetTop.appendChild(budgetControls);
        budgetBox.appendChild(budgetTop);

        var budgetTotal = el('div', 'budget-total', '0원');
        budgetTotal.setAttribute('aria-live', 'polite');
        budgetBox.appendChild(budgetTotal);

        budgetBox.appendChild(el('p', 'budget-caveat', '※ 최소 옵션 기준 · 배송비 별도'));

        var budgetExcluded = el('p', 'budget-excluded', '');
        budgetExcluded.hidden = true;
        budgetBox.appendChild(budgetExcluded);

        body.appendChild(budgetBox);

        calcState = {
          entries: [],
          budgetTotal: budgetTotal,
          budgetCount: budgetCount,
          budgetExcluded: budgetExcluded,
          toggleAllBtn: toggleAllBtn,
          linksBtn: null
        };
      }

      if (ep.note) body.appendChild(el('p', 'ep-note', ep.note));

      if (ep.blog && ep.blog.url) {
        var blogLink = el('a', 'ep-cta');
        blogLink.href = ep.blog.url;
        blogLink.target = '_blank';
        blogLink.rel = 'noopener noreferrer';
        blogLink.appendChild(el('span', 'ep-cta-label', ep.blog.label || '블로그 보기'));
        var blogArrow = el('span', 'ep-cta-arrow', '→');
        blogArrow.setAttribute('aria-hidden', 'true');
        blogLink.appendChild(blogArrow);
        body.appendChild(blogLink);
      }

      if (ep.instagram && ep.instagram.url) {
        var igLink = el('a', 'ep-ig');
        igLink.href = ep.instagram.url;
        igLink.target = '_blank';
        igLink.rel = 'noopener noreferrer';
        igLink.appendChild(el('span', 'ep-cta-label', ep.instagram.label || '인스타그램 보기'));
        var igArrow = el('span', 'ep-cta-arrow', '→');
        igArrow.setAttribute('aria-hidden', 'true');
        igLink.appendChild(igArrow);
        body.appendChild(igLink);
      }

      function recalcBudget() {
        if (!calcState) return;
        var sum = 0;
        var checkedCount = 0;
        var excludedCount = 0;

        calcState.entries.forEach(function (entry) {
          var isChecked = entry.checkbox.checked;
          entry.row.classList.toggle('checked', isChecked);
          entry.row.classList.toggle('unchecked', !isChecked);
          if (isChecked) {
            checkedCount += 1;
            if (entry.price !== null) {
              sum += entry.price;
            } else {
              excludedCount += 1;
            }
          }
        });

        calcState.budgetTotal.textContent = formatWon(sum);
        calcState.budgetCount.textContent = checkedCount + ' / ' + calcState.entries.length + '개 선택';
        calcState.toggleAllBtn.textContent = checkedCount === calcState.entries.length ? '전체 해제' : '전체 선택';

        if (excludedCount > 0) {
          calcState.budgetExcluded.textContent = '※ 가격 확인 필요 ' + excludedCount + '개 항목은 합계에서 제외되었어요.';
          calcState.budgetExcluded.hidden = false;
        } else {
          calcState.budgetExcluded.hidden = true;
        }

        if (calcState.linksBtn) {
          calcState.linksBtn.disabled = checkedCount === 0;
          calcState.linksBtn.textContent = checkedCount > 0
            ? '선택한 가구 최저가 링크 모아보기 (' + checkedCount + '개)'
            : '선택한 가구가 없어요';
        }
      }

      var listEl = el('ol', 'ep-items');
      epItems.forEach(function (item, index) {
        var li = document.createElement('li');

        function buildItemInner(targetLink, parsedPrice) {
          if (item.thumb) {
            var thumbImg = el('img', 'ep-item-thumb');
            thumbImg.src = item.thumb;
            thumbImg.alt = (item.name || '') + ' 상품 사진';
            thumbImg.width = 56;
            thumbImg.height = 56;
            thumbImg.loading = 'lazy';
            thumbImg.decoding = 'async';
            targetLink.appendChild(thumbImg);
          } else {
            var ph = el('span', 'ep-item-thumb ph', storeMark(item.store));
            ph.setAttribute('data-store', item.store || '');
            ph.setAttribute('aria-hidden', 'true');
            targetLink.appendChild(ph);
          }

          var main = el('span', 'ep-item-main');
          var top = el('span', 'ep-item-top');
          top.appendChild(el('span', 'ep-item-num', String(index + 1)));
          top.appendChild(el('span', 'ep-item-store', item.store || ''));

          var priceText = enableCalculator
            ? formatItemPriceDisplay(item, parsedPrice)
            : (item.price || '가격 확인 필요');
          var priceEl = el('span', 'ep-item-price', priceText);
          if (enableCalculator && parsedPrice === null) {
            priceEl.classList.add('unconfirmed');
          }
          top.appendChild(priceEl);

          var itemArrow = el('span', 'ep-item-arrow', '→');
          itemArrow.setAttribute('aria-hidden', 'true');
          top.appendChild(itemArrow);
          main.appendChild(top);

          main.appendChild(el('span', 'ep-item-title', item.name || ''));

          if (item.badge) {
            var foot = el('span', 'ep-item-foot');
            foot.appendChild(el('span', 'ep-warn', item.badge));
            main.appendChild(foot);
          }

          targetLink.appendChild(main);
        }

        if (enableCalculator) {
          var parsedPrice = parseNumericPrice(item);
          var row = el('div', 'ep-item-row checked');

          var checkWrap = el('label', 'ep-check-wrap');
          var checkbox = document.createElement('input');
          checkbox.type = 'checkbox';
          checkbox.className = 'ep-check';
          checkbox.checked = true;
          checkbox.setAttribute('aria-label', (index + 1) + '번 ' + (item.name || '') + ' 견적 포함');
          checkbox.addEventListener('change', recalcBudget);
          checkWrap.appendChild(checkbox);
          row.appendChild(checkWrap);

          var link = el('a', 'ep-item-link');
          link.href = item.url || '#';
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          buildItemInner(link, parsedPrice);
          row.appendChild(link);

          calcState.entries.push({
            index: index + 1,
            item: item,
            price: parsedPrice,
            checkbox: checkbox,
            row: row
          });

          li.appendChild(row);
        } else {
          var setLink = el('a', 'ep-item');
          setLink.href = item.url || '#';
          setLink.target = '_blank';
          setLink.rel = 'noopener noreferrer';
          buildItemInner(setLink, null);
          li.appendChild(setLink);
        }

        listEl.appendChild(li);
      });
      body.appendChild(listEl);

      if (enableCalculator && calcState) {
        var linksBtn = el('button', 'ep-links-btn', '선택한 가구 최저가 링크 모아보기');
        linksBtn.type = 'button';
        calcState.linksBtn = linksBtn;

        linksBtn.addEventListener('click', function () {
          var selectedEntries = [];
          var sum = 0;
          var excludedCount = 0;
          calcState.entries.forEach(function (entry) {
            if (entry.checkbox.checked) {
              selectedEntries.push(entry);
              if (entry.price !== null) {
                sum += entry.price;
              } else {
                excludedCount += 1;
              }
            }
          });
          if (!selectedEntries.length) return;
          openLinksModal(ep, selectedEntries, sum, excludedCount);
        });

        calcState.toggleAllBtn.addEventListener('click', function () {
          var allChecked = calcState.entries.every(function (entry) { return entry.checkbox.checked; });
          var nextState = !allChecked;
          calcState.entries.forEach(function (entry) { entry.checkbox.checked = nextState; });
          recalcBudget();
        });

        body.appendChild(linksBtn);
        recalcBudget();
      }

      if (ep.disclosure) {
        body.appendChild(el('p', 'ep-disclosure', ep.disclosure));
      }

      head.addEventListener('click', function () {
        var willOpen = !card.classList.contains('open');
        toggleEpisode(card, willOpen, wrapper);
        if (willOpen) {
          try {
            history.replaceState(null, '', location.pathname + location.search + '#' + ep.id);
          } catch (error) {}
        }
      });

      card.appendChild(head);
      card.appendChild(body);
      wrapper.appendChild(card);
    });
  }

  function toggleEpisode(card, open, wrapper) {
    var scope = wrapper || episodesWrap;
    var allCards = Array.prototype.slice.call(scope.querySelectorAll('.ep-card'));
    allCards.forEach(function (item) {
      var isOpen = item === card && open;
      item.classList.toggle('open', isOpen);
      var head = item.querySelector('.ep-head');
      var body = item.querySelector('.ep-body');
      if (head) head.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (body) body.hidden = !isOpen;
    });
  }

  // ===== 🔥 최신 세트 배너 (단품 템 상단) =====
  function renderLatestSets() {
    if (!latestTrack) return;
    latestTrack.innerHTML = '';
    var latest = sets.slice(0, LATEST_SET_LIMIT);
    latest.forEach(function (ep) {
      var epItems = Array.isArray(ep.items) ? ep.items : [];
      var btn = el('button', 'latest-card');
      btn.type = 'button';
      btn.setAttribute('data-set-id', ep.id);
      btn.setAttribute('aria-label', '최신 세트 ' + (ep.short || ep.title) + ' — 세트 템에서 바로 열기');

      if (ep.cover) {
        var thumb = el('img', 'latest-thumb');
        thumb.src = ep.cover;
        thumb.alt = '';
        thumb.loading = 'lazy';
        btn.appendChild(thumb);
      }

      var info = el('span', 'latest-info');
      info.appendChild(el('span', 'latest-kicker', '콜라보 세트'));
      info.appendChild(el('span', 'latest-name', ep.short || ep.title));
      info.appendChild(el('span', 'latest-meta', '아이템 ' + epItems.length + '종'));
      btn.appendChild(info);

      btn.addEventListener('click', function () { openSet(ep.id); });
      latestTrack.appendChild(btn);
    });
    var section = document.getElementById('latestSets');
    if (section) section.hidden = latest.length === 0;
  }

  function openSet(id) {
    setTab('sets');
    var card = document.getElementById(id);
    if (!card || !card.classList || !card.classList.contains('ep-card')) return;
    toggleEpisode(card, true, setCardsWrap);
    try {
      history.replaceState(null, '', location.pathname + location.search + '#' + id);
    } catch (error) {}
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () { scrollToTarget(card, true); });
    });
  }

  function syncTabsHeight() {
    if (!tabsBar) return;
    document.documentElement.style.setProperty('--tabs-h', tabsBar.offsetHeight + 'px');
  }

  function scrollToTarget(target, smooth) {
    if (!target) return;
    var offset = (tabsBar ? tabsBar.offsetHeight : 0) + 10;
    if (activeTab === 'items') {
      var filtersEl = document.querySelector('.filters');
      if (filtersEl) offset += filtersEl.offsetHeight;
    }
    var y = target.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' });
  }

  function hashOwner(hash) {
    if (!hash || hash === '#') return null;
    var key = hash.replace(/^#/, '').toLowerCase();
    if (key === 'dream') return 'dream';
    if (key === 'sets') return 'sets';
    var node = document.getElementById(key) || document.getElementById(hash.slice(1));
    if (node && node.classList && node.classList.contains('ep-card')) {
      return setCardsWrap.contains(node) ? 'sets' : 'dream';
    }
    return null;
  }

  function setTab(name, silentHash) {
    activeTab = panels[name] ? name : 'items';
    tabBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-tab') === activeTab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panelItems.hidden = activeTab !== 'items';
    panelSets.hidden = activeTab !== 'sets';
    panelDream.hidden = activeTab !== 'dream';
    if (activeTab === 'items') render();
    if (!silentHash) {
      try {
        var owner = hashOwner(location.hash);
        if (activeTab === 'items') {
          if (owner) history.replaceState(null, '', location.pathname + location.search);
        } else if (owner !== activeTab) {
          history.replaceState(null, '', location.pathname + location.search + HASH_BY_TAB[activeTab]);
        }
      } catch (error) {}
    }
  }

  function selectTab(name) {
    var before = activeTab;
    setTab(name);
    if (before === activeTab) return;
    var tabsH = tabsBar ? tabsBar.offsetHeight : 0;
    var panelTop = panels[activeTab].getBoundingClientRect().top + window.pageYOffset;
    if (window.pageYOffset > panelTop - tabsH) {
      window.scrollTo({ top: Math.max(0, panelTop - tabsH - 8), behavior: 'smooth' });
    }
  }

  function applyHash(smooth) {
    var hash = location.hash || '';

    if (!hash || hash === '#') {
      setTab('items', true);
      return;
    }

    var key = hash.replace(/^#/, '').toLowerCase();

    if (key === 'dream' || key === 'sets') {
      setTab(key, true);
      if (key === 'dream') {
        var first = episodesWrap.querySelector('.ep-card');
        if (first) {
          toggleEpisode(first, true, episodesWrap);
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () { scrollToTarget(first, smooth); });
          });
        }
      } else if (smooth) {
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () { scrollToTarget(panelSets, true); });
        });
      }
      return;
    }

    // 세트/에피소드 카드 딥링크 (#livingroom · #homeparty · #vanity · #ep1~#ep7 등)
    var node = document.getElementById(key) || document.getElementById(hash.slice(1));
    if (node && node.classList && node.classList.contains('ep-card')) {
      var inSets = setCardsWrap.contains(node);
      setTab(inSets ? 'sets' : 'dream', true);
      toggleEpisode(node, true, inSets ? setCardsWrap : episodesWrap);
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () { scrollToTarget(node, smooth); });
      });
      return;
    }

    // 숫자 해시(#32, #28 등): 단품 탭 유지 + 해당 번호 상품으로 이동
    var numMatch = hash.match(/^#(\d+)$/);
    if (numMatch) {
      setTab('items', true);
      var num = Number(numMatch[1]);
      var hit = null;
      cards.forEach(function (item) { if (item._num === num) hit = item; });
      if (hit) {
        if (hit.hidden) resetAll();
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () { scrollToTarget(hit, smooth); });
        });
      }
      return;
    }

    setTab('items', true);
  }

  // ===== 이벤트 바인딩 =====
  input.addEventListener('input', render);
  input.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && input.value) {
      input.value = '';
      render();
    }
  });
  clearBtn.addEventListener('click', function () {
    input.value = '';
    render();
    input.focus();
  });
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      setCategory(chip.getAttribute('data-cat'));
    });
  });
  resetBtn.addEventListener('click', function () {
    resetAll();
    input.focus();
  });
  tabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      selectTab(btn.getAttribute('data-tab'));
    });
  });
  if (latestMore) {
    latestMore.addEventListener('click', function () {
      selectTab('sets');
    });
  }

  window.addEventListener('resize', syncTabsHeight);
  window.addEventListener('hashchange', function () { applyHash(true); });

  // ===== 데이터 로드 (빌드 없는 순수 정적 fetch) =====
  function init() {
    syncTabsHeight();

    fetch('./data/links.json', { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        if (loadError) loadError.hidden = true;

        var singleItems = Array.isArray(data && data.singleItems) ? data.singleItems : [];
        sets = sortedCopy(data && data.collabSets);
        episodes = sortedCopy(data && data.dreamEpisodes);

        renderSingleItems(singleItems);
        renderCollection(sets, setCardsWrap, { enableCalculator: false });
        renderCollection(episodes, episodesWrap, { enableCalculator: true });
        renderLatestSets();

        setCountLabel.textContent = '총 ' + sets.length + '세트';
        episodeCountLabel.textContent = '총 ' + episodes.length + '편';

        render();
        syncTabsHeight();
        applyHash(false);
      })
      .catch(function (err) {
        if (loadError) loadError.hidden = false;
        countLabel.textContent = '불러오기 실패';
        if (window.console && console.error) {
          console.error('[taks-pick-links] Failed to load data/links.json:', err);
        }
      });
  }

  init();
})();
