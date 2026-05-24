// 로컬 데이터 스토어 관리 클래스
class MemoStore {
  static getMemos() {
    const memos = localStorage.getItem('auramemo_memos');
    return memos ? JSON.parse(memos) : [];
  }

  static saveMemos(memos) {
    localStorage.setItem('auramemo_memos', JSON.stringify(memos));
  }

  static addMemo(memo) {
    const memos = this.getMemos();
    memos.push(memo);
    this.saveMemos(memos);
  }

  static updateMemo(updatedMemo) {
    const memos = this.getMemos();
    const index = memos.findIndex(m => m.id === updatedMemo.id);
    if (index !== -1) {
      memos[index] = updatedMemo;
      this.saveMemos(memos);
    }
  }

  static deleteMemo(id) {
    const memos = this.getMemos();
    const filteredMemos = memos.filter(m => m.id !== id);
    this.saveMemos(filteredMemos);
  }
}

// 애플리케이션 상태 및 UI 제어
document.addEventListener('DOMContentLoaded', () => {
  // DOM 요소 선택
  const memoListContainer = document.getElementById('memo-list-container');
  const emptyState = document.getElementById('empty-state');
  const pinnedSection = document.getElementById('pinned-section');
  const allSection = document.getElementById('all-section');
  const pinnedMemoGrid = document.getElementById('pinned-memo-grid');
  const allMemoGrid = document.getElementById('all-memo-grid');
  
  const searchInput = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const categoryTabs = document.getElementById('category-tabs');
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  
  const addMemoBtn = document.getElementById('add-memo-btn');
  const memoModal = document.getElementById('memo-modal');
  const bottomSheet = document.getElementById('bottom-sheet');
  const memoForm = document.getElementById('memo-form');
  const modalModeTitle = document.getElementById('modal-mode-title');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const pinToggleBtn = document.getElementById('pin-toggle-btn');
  const deleteMemoBtn = document.getElementById('delete-memo-btn');
  
  const memoTitleInput = document.getElementById('memo-title');
  const memoContentInput = document.getElementById('memo-content');
  
  // 현재 활성화된 상태 변수들
  let currentEditingId = null;
  let isCurrentMemoPinned = false;
  let activeCategoryFilter = 'all';
  let searchQuery = '';
  
  // 1. 테마(Dark/Light) 초기화 및 제어
  const savedTheme = localStorage.getItem('auramemo_theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.remove('dark-theme');
    document.body.classList.add('light-theme');
  } else {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
  }

  themeToggleBtn.addEventListener('click', () => {
    if (document.body.classList.contains('dark-theme')) {
      document.body.classList.replace('dark-theme', 'light-theme');
      localStorage.setItem('auramemo_theme', 'light');
    } else {
      document.body.classList.replace('light-theme', 'dark-theme');
      localStorage.setItem('auramemo_theme', 'dark');
    }
  });

  // 2. 모달 열기/닫기 제어
  const openModal = (memoId = null) => {
    memoForm.reset();
    currentEditingId = memoId;
    
    // 기본 선택 상태 설정
    document.querySelector('input[name="memo-category"][value="personal"]').checked = true;
    document.querySelector('input[name="memo-color"][value="default"]').checked = true;
    
    if (memoId) {
      // 편집 모드
      const memos = MemoStore.getMemos();
      const memo = memos.find(m => m.id === memoId);
      if (memo) {
        modalModeTitle.textContent = '메모 편집';
        memoTitleInput.value = memo.title;
        memoContentInput.value = memo.content;
        
        // 카테고리 설정
        const categoryRadio = document.querySelector(`input[name="memo-category"][value="${memo.category}"]`);
        if (categoryRadio) categoryRadio.checked = true;
        
        // 컬러 설정
        const colorRadio = document.querySelector(`input[name="memo-color"][value="${memo.color}"]`);
        if (colorRadio) colorRadio.checked = true;
        
        // 핀 상태 설정
        isCurrentMemoPinned = memo.isPinned;
        updatePinButtonUI();
        
        deleteMemoBtn.style.display = 'flex';
      }
    } else {
      // 새 메모 추가 모드
      modalModeTitle.textContent = '새 메모 작성';
      isCurrentMemoPinned = false;
      updatePinButtonUI();
      deleteMemoBtn.style.display = 'none';
    }
    
    memoModal.classList.add('show');
    memoTitleInput.focus();
  };

  const closeModal = () => {
    memoModal.classList.remove('show');
    currentEditingId = null;
  };

  const updatePinButtonUI = () => {
    if (isCurrentMemoPinned) {
      pinToggleBtn.classList.add('active');
    } else {
      pinToggleBtn.classList.remove('active');
    }
  };

  addMemoBtn.addEventListener('click', () => openModal());
  modalCloseBtn.addEventListener('click', closeModal);
  
  // 모달 외부 영역 클릭 시 닫기
  memoModal.addEventListener('click', (e) => {
    if (e.target === memoModal) closeModal();
  });

  // 핀 상태 토글 버튼 클릭
  pinToggleBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isCurrentMemoPinned = !isCurrentMemoPinned;
    updatePinButtonUI();
    
    // 모바일 햅틱 흉내 (작은 진동 효과 제공 가능할 시 브라우저 진동 API 사용)
    if (navigator.vibrate) navigator.vibrate(10);
  });

  // 3. 메모 렌더링 함수
  const renderMemos = () => {
    const memos = MemoStore.getMemos();
    
    // 필터링 적용 (카테고리 & 검색어)
    const filteredMemos = memos.filter(memo => {
      const matchesCategory = activeCategoryFilter === 'all' || memo.category === activeCategoryFilter;
      const matchesSearch = memo.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            memo.content.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });

    // 정렬 (최신 생성일 순)
    filteredMemos.sort((a, b) => b.createdAt - a.createdAt);

    const pinnedMemos = filteredMemos.filter(m => m.isPinned);
    const normalMemos = filteredMemos.filter(m => !m.isPinned);

    // 그리드 초기화
    pinnedMemoGrid.innerHTML = '';
    allMemoGrid.innerHTML = '';

    // 빈 화면 상태 처리
    if (filteredMemos.length === 0) {
      emptyState.style.display = 'flex';
      pinnedSection.style.display = 'none';
      allSection.style.display = 'none';
      
      if (searchQuery !== '') {
        document.querySelector('.empty-title').textContent = '검색 결과가 없습니다';
        document.querySelector('.empty-desc').textContent = '다른 키워드로 검색해 보세요.';
      } else {
        document.querySelector('.empty-title').textContent = '작성된 메모가 없습니다';
        document.querySelector('.empty-desc').textContent = '아래의 + 버튼을 눌러 첫 번째 메모를 작성해 보세요.';
      }
      return;
    }

    emptyState.style.display = 'none';

    // 핀 고정 메모 그리드 생성
    if (pinnedMemos.length > 0) {
      pinnedSection.style.display = 'block';
      pinnedMemos.forEach(memo => pinnedMemoGrid.appendChild(createMemoCard(memo)));
    } else {
      pinnedSection.style.display = 'none';
    }

    // 일반 메모 그리드 생성
    if (normalMemos.length > 0) {
      allSection.style.display = 'block';
      // 카테고리 필터링이 되어 있다면 타이틀 변경
      const normalTitle = document.getElementById('normal-section-title');
      if (activeCategoryFilter !== 'all') {
        const catNames = { work: '💼 업무', personal: '🏠 개인', ideas: '💡 아이디어', todo: '✅ 할 일' };
        normalTitle.textContent = `${catNames[activeCategoryFilter]} 메모`;
      } else {
        normalTitle.textContent = '메모';
      }
      normalMemos.forEach(memo => allMemoGrid.appendChild(createMemoCard(memo)));
    } else {
      allSection.style.display = 'none';
    }
  };

  // 메모 카드 HTML 엘리먼트 생성
  const createMemoCard = (memo) => {
    const card = document.createElement('div');
    card.className = `memo-card color-${memo.color}`;
    card.dataset.id = memo.id;

    // 카테고리 텍스트 매핑
    const categoryLabels = {
      work: '💼 업무',
      personal: '🏠 개인',
      ideas: '💡 아이디어',
      todo: '✅ 할 일'
    };

    // 날짜 포맷 (예: 5월 24일)
    const date = new Date(memo.createdAt);
    const dateString = `${date.getMonth() + 1}월 ${date.getDate()}일`;

    // 메모 내용 요약 처리
    let contentHtml = '';
    if (memo.category === 'todo') {
      // 할 일 리스트 전용 렌더링 지원 (체크박스형)
      const lines = memo.content.split('\n');
      const isTodoDone = memo.isTodoDone || false;
      if (isTodoDone) card.classList.add('todo-completed');
      
      contentHtml = `<p class="memo-card-preview" style="font-weight: 500;">📋 ${lines[0] || '할 일 내용 없음'}</p>`;
    } else {
      contentHtml = `<p class="memo-card-preview">${escapeHtml(memo.content)}</p>`;
    }

    card.innerHTML = `
      <div class="memo-card-top">
        <span class="memo-card-tag tag-${memo.category}">${categoryLabels[memo.category]}</span>
        <h3 class="memo-card-title">${escapeHtml(memo.title || '제목 없음')}</h3>
        ${contentHtml}
      </div>
      <div class="memo-card-bottom">
        <span>${dateString}</span>
        ${memo.isPinned ? `
          <svg class="memo-card-pin-indicator" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
          </svg>
        ` : ''}
      </div>
    `;

    // 카드 클릭이벤트 (편집 모달 열기)
    card.addEventListener('click', () => {
      openModal(memo.id);
    });

    return card;
  };

  // HTML 이스케이프 유틸리티
  const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
  };

  // 4. 메모 저장 (추가/수정) 처리
  memoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const title = memoTitleInput.value.trim();
    const content = memoContentInput.value.trim();
    const category = document.querySelector('input[name="memo-category"]:checked').value;
    const color = document.querySelector('input[name="memo-color"]:checked').value;

    // 제목과 내용이 모두 없으면 저장하지 않음
    if (!title && !content) {
      closeModal();
      return;
    }

    if (currentEditingId) {
      // 수정
      const memos = MemoStore.getMemos();
      const existingMemo = memos.find(m => m.id === currentEditingId);
      if (existingMemo) {
        const updatedMemo = {
          ...existingMemo,
          title,
          content,
          category,
          color,
          isPinned: isCurrentMemoPinned,
          updatedAt: Date.now()
        };
        MemoStore.updateMemo(updatedMemo);
      }
    } else {
      // 새 메모 추가
      const newMemo = {
        id: 'memo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        title,
        content,
        category,
        color,
        isPinned: isCurrentMemoPinned,
        isTodoDone: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      MemoStore.addMemo(newMemo);
    }

    closeModal();
    renderMemos();
  });

  // 5. 메모 삭제 제어
  deleteMemoBtn.addEventListener('click', () => {
    if (currentEditingId) {
      if (confirm('이 메모를 정말 삭제할까요?')) {
        MemoStore.deleteMemo(currentEditingId);
        closeModal();
        renderMemos();
      }
    }
  });

  // 6. 실시간 검색 제어
  searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    if (searchQuery.length > 0) {
      searchClearBtn.style.display = 'flex';
    } else {
      searchClearBtn.style.display = 'none';
    }
    renderMemos();
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchQuery = '';
    searchClearBtn.style.display = 'none';
    renderMemos();
    searchInput.focus();
  });

  // 7. 카테고리 필터링 탭 제어
  categoryTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('.category-tab');
    if (!tab) return;

    // 기존 활성화 탭 해제 및 새 탭 활성화
    document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    activeCategoryFilter = tab.dataset.category;
    renderMemos();
    
    // 모바일 터치 피드백
    if (navigator.vibrate) navigator.vibrate(5);
  });

  // 8. 초기 메모 목록 및 데모 데이터 구성
  const initApp = () => {
    const memos = MemoStore.getMemos();
    if (memos.length === 0) {
      // 사용자가 앱을 처음 켰을 때 유용한 데모 데이터 3개 생성
      const demoMemos = [
        {
          id: 'demo_1',
          title: '💡 AuraMemo 앱 사용 팁',
          content: 'AuraMemo는 스마트폰에 특화된 메모장입니다.\n\n1. 오른쪽 하단 + 버튼으로 빠르게 메모를 작성하세요.\n2. 상단 핀 버튼을 눌러 중요한 메모를 고정할 수 있습니다.\n3. 메모 카드의 다양한 색상을 설정해 보세요!',
          category: 'ideas',
          color: 'purple',
          isPinned: true,
          createdAt: Date.now() - 100000,
          updatedAt: Date.now() - 100000
        },
        {
          id: 'demo_2',
          title: '📋 오늘 장보기 목록',
          content: '우유, 사과, 바나나, 시리얼, 파스타 소스 구매하기',
          category: 'todo',
          color: 'yellow',
          isPinned: false,
          isTodoDone: false,
          createdAt: Date.now() - 50000,
          updatedAt: Date.now() - 50000
        },
        {
          id: 'demo_3',
          title: '💼 프로젝트 릴리즈 계획',
          content: '다음 주 수요일까지 APK 빌드 완료 후 모바일 기기에 직접 설치 및 최종 검증하기.',
          category: 'work',
          color: 'blue',
          isPinned: false,
          createdAt: Date.now(),
          updatedAt: Date.now()
        }
      ];
      MemoStore.saveMemos(demoMemos);
    }
    renderMemos();
  };

  initApp();

  // 9. PWA 서비스 워커 등록
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then((reg) => console.log('서비스 워커 등록 완료. 범위:', reg.scope))
        .catch((err) => console.error('서비스 워커 등록 실패:', err));
    });
  }
});
