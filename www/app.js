(function () {
  const { useState, useEffect, useCallback, createElement: h } = React;

  const IS_NATIVE_APP = Boolean(window.UR_NATIVE_APP || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()));

  function getServerOrigin() {
    if (!IS_NATIVE_APP) return '';
    const saved = (localStorage.getItem('ur_server_url') || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
    return (window.UR_DEFAULT_SERVER || 'http://10.130.217.46:8000').replace(/\/+$/, '');
  }

  function getApiBase() {
    return `${getServerOrigin()}/api/v1`;
  }

  const PAGE_ROUTES = {
    '/': 'home',
    '/universities': 'universities',
    '/archive': 'archive',
    '/ideas': 'ideas',
    '/library': 'library',
    '/pricing': 'pricing',
    '/similarity': 'similarity',
    '/ai': 'ai',
    '/about': 'about',
    '/profile': 'profile',
    '/workspace': 'workspace',
  };

  const PAGE_PATHS = Object.fromEntries(Object.entries(PAGE_ROUTES).map(([p, k]) => [k, p]));

  function parseRoute() {
    const path = window.location.pathname;
    if (path.startsWith('/universities/') && path.length > '/universities/'.length) {
      return { page: 'university_portal', slug: decodeURIComponent(path.slice('/universities/'.length)) };
    }
    return { page: PAGE_ROUTES[path] || 'home', slug: null };
  }

  async function apiFetch(path, options = {}, token = null) {
    const isFormData = options.body instanceof FormData;
    const headers = {
      Accept: 'application/json',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${getApiBase()}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.message || (data.errors ? Object.values(data.errors).flat().join(' ') : 'Request failed');
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function Badge({ children, tone = 'slate' }) {
    const tones = {
      emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      amber: 'bg-amber-50 text-amber-700 border-amber-200',
      rose: 'bg-rose-50 text-rose-700 border-rose-200',
      sky: 'bg-sky-50 text-sky-700 border-sky-200',
      indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      slate: 'bg-slate-100 text-slate-700 border-slate-200',
    };
    return h('span', { className: `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tones[tone] || tones.slate}` }, children);
  }

  function BrandEmblemSvg({ size = 36, dark = true, animate = false }) {
    const bookColor = dark ? '#ecfdf5' : '#047857';
    const circuitColor = dark ? '#34d399' : '#059669';
    const drawCls = animate ? 'ur-svg-draw' : '';
    return h('svg', {
      width: size,
      height: size,
      viewBox: '0 0 200 185',
      fill: 'none',
      xmlns: 'http://www.w3.org/2000/svg',
      className: 'shrink-0 overflow-visible',
    },
      h('path', {
        d: 'M22 148 C48 134, 78 136, 100 154 C122 136, 152 134, 178 148 L164 114 C142 104, 118 108, 100 124 C82 108, 58 104, 36 114 Z',
        stroke: bookColor,
        strokeWidth: 7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        className: drawCls,
      }),
      h('path', { d: 'M100 124 L100 154', stroke: bookColor, strokeWidth: 6, strokeLinecap: 'round', className: drawCls }),
      h('path', { d: 'M76 118 L76 92 L58 76 L58 64', stroke: circuitColor, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round', className: drawCls }),
      h('path', { d: 'M124 118 L124 92 L142 76 L142 64', stroke: circuitColor, strokeWidth: 5, strokeLinecap: 'round', strokeLinejoin: 'round', className: drawCls }),
      h('path', { d: 'M64 114 L64 98 L42 82', stroke: '#f59e0b', strokeWidth: 4.5, strokeLinecap: 'round', strokeLinejoin: 'round', className: drawCls }),
      h('path', { d: 'M136 114 L136 98 L158 82', stroke: '#f59e0b', strokeWidth: 4.5, strokeLinecap: 'round', strokeLinejoin: 'round', className: drawCls }),
      h('path', { d: 'M100 116 L100 84', stroke: '#f59e0b', strokeWidth: 5, strokeLinecap: 'round', className: drawCls }),
      h('circle', { cx: 58, cy: 61, r: 5.5, fill: circuitColor }),
      h('circle', { cx: 142, cy: 61, r: 5.5, fill: circuitColor }),
      h('circle', { cx: 39, cy: 80, r: 5, fill: '#f59e0b' }),
      h('circle', { cx: 161, cy: 80, r: 5, fill: '#f59e0b' }),
      h('circle', { cx: 100, cy: 80, r: 5, fill: '#f59e0b' }),
      h('g', { className: 'ur-spark-float' },
        h('path', { fill: '#f59e0b', d: 'M100 8 Q103 30 124 36 Q103 42 100 64 Q97 42 76 36 Q97 30 100 8 Z' }),
        h('path', { fill: '#fef3c7', d: 'M100 22 Q101.5 33 111 36 Q101.5 39 100 50 Q98.5 39 89 36 Q98.5 33 100 22 Z' })
      )
    );
  }

  function buildApaCitation(work) {
    const authors = (work.authors || []).map((a) => a.author_name).join(', ') || 'Author(s)';
    const year = work.completion_year || 'n.d.';
    const uni = work.university?.name || 'Bangladeshi University';
    const typeLabel = (work.work_type || 'thesis').toUpperCase();
    return `${authors} (${year}). ${work.title} [${typeLabel}, ${uni}]. UniResearch BD.`;
  }

  function buildBibtexCitation(work) {
    const key = (work.slug || `work${work.id}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24);
    const authors = (work.authors || []).map((a) => a.author_name).join(' and ') || 'Unknown';
    const uni = work.university?.name || 'Bangladeshi University';
    return `@mastersthesis{${key},\n  author = {${authors}},\n  title = {${work.title}},\n  school = {${uni}},\n  year = {${work.completion_year || 2025}}\n}`;
  }

  function App() {
    const initial = parseRoute();
    const [page, setPage] = useState(initial.page);
    const [portalSlug, setPortalSlug] = useState(initial.slug);
    const [portalData, setPortalData] = useState(null);
    const [portalDeptId, setPortalDeptId] = useState('');
    const [portalStage, setPortalStage] = useState('');
    const [portalWorks, setPortalWorks] = useState([]);

    const [mobileMenu, setMobileMenu] = useState(false);
    const [token, setToken] = useState(() => localStorage.getItem('ur_token') || '');
    const [user, setUser] = useState(null);
    const [booting, setBooting] = useState(Boolean(localStorage.getItem('ur_token')));
    const [authModal, setAuthModal] = useState(false);
    const [authOptions, setAuthOptions] = useState({ universities: [], departments: [], oauth: { google: false, github: false }, smtp_configured: false });

    const [taxonomy, setTaxonomy] = useState({ universities: [], departments: [], research_areas: [], technologies: [], stats: {} });
    const [plans, setPlans] = useState([]);
    const [subscriptions, setSubscriptions] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [works, setWorks] = useState([]);
    const [myWorks, setMyWorks] = useState([]);
    const [papers, setPapers] = useState([]);
    const [books, setBooks] = useState([]);
    const [ideas, setIdeas] = useState([]);
    const [collections, setCollections] = useState([]);
    const [modQueue, setModQueue] = useState([]);
    const [pendingUsers, setPendingUsers] = useState([]);
    const [toast, setToast] = useState(null);
    const [introSplash, setIntroSplash] = useState(() => sessionStorage.getItem('ur_intro_seen') !== '1');
    const [motionStudio, setMotionStudio] = useState({ open: false, theme: 'dark', mode: 'full', lang: 'en', loop: false, hideUi: false, key: 0 });
    const [apkPopupOpen, setApkPopupOpen] = useState(() => !IS_NATIVE_APP && localStorage.getItem('ur_apk_popup_dismissed') !== '1');
    const [serverModal, setServerModal] = useState(false);
    const [serverUrlInput, setServerUrlInput] = useState(() => getServerOrigin());
    const [bioEnabled, setBioEnabled] = useState(() => localStorage.getItem('ur_bio_enabled') === '1');
    const [cameraPhoto, setCameraPhoto] = useState(null);
    const [pushStatus, setPushStatus] = useState('Not enabled yet');
    const [selectedWork, setSelectedWork] = useState(null);
    const [heroSearch, setHeroSearch] = useState('');
    const [uniSearch, setUniSearch] = useState('');
    const [uniTypeFilter, setUniTypeFilter] = useState('');

    // Checkout Modal State
    const [checkoutModal, setCheckoutModal] = useState(false);
    const [checkoutLoading, setCheckoutLoading] = useState(false);
    const [checkoutForm, setCheckoutForm] = useState({
      plan_type: 'single_department',
      billing_cycle: 'monthly',
      university_id: '',
      department_id: '',
      payment_method: 'bkash',
      payer_account: '01711000000',
    });

    // Archive Filters
    const [filters, setFilters] = useState({
      q: '', university_id: '', department_id: '', batch: '', work_type: '', work_stage: '', research_area_id: '', technology_id: '', sort: 'newest',
    });
    const [ideaFilter, setIdeaFilter] = useState({ q: '', difficulty_level: '', target_degree: '', research_area_id: '' });
    const [libraryFilter, setLibraryFilter] = useState({ q: '', license_type: '' });

    // Similarity State
    const [simForm, setSimForm] = useState({ title: '', abstract: '', research_area_ids: [], technology_ids: [] });
    const [simResult, setSimResult] = useState(null);
    const [simLoading, setSimLoading] = useState(false);

    // AI Chat State
    const [aiInput, setAiInput] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [aiMeta, setAiMeta] = useState({ provider: '', llm_configured: false, matches: [] });
    const [aiMessages, setAiMessages] = useState([
      {
        role: 'assistant',
        content: 'Assalamu Alaikum! Ami Uni Research Bangladesh er official AI Research Assistant. Tomar thesis topic, project idea, ba research question share koro (Bangla, Banglish, ba English e)—ami uniqueness check, duplication risk, notun research angle, ebong book/keyword guidance debo.',
      },
    ]);

    // Auth Modal State (Default: Student ID Login!)
    const [authMode, setAuthMode] = useState('login'); // 'login' | 'register' | 'verify' | 'forgot' | 'reset'
    const [loginMethod, setLoginMethod] = useState('student_id'); // 'student_id' | 'email'
    const [authLoading, setAuthLoading] = useState(false);
    const [authForm, setAuthForm] = useState({
      name: '', email: '', password: '', university_id: '', department_id: '', batch: '2021', student_id_number: '', bio: '', otp: '',
    });

    // Workspace & Contribution Form
    const [workspaceTab, setWorkspaceTab] = useState('submit'); // 'submit' | 'mine' | 'collections' | 'subscriptions' | 'password' | 'moderation'
    const [pwdForm, setPwdForm] = useState({ code: '', password: '', codeSent: false, loading: false });
    const [profileForm, setProfileForm] = useState({
      name: '', email: '', department_id: '', batch: '', bio: '', orcid_or_scholar_url: '', saving: false,
    });
    const [editingWorkId, setEditingWorkId] = useState(null);
    const [contribType, setContribType] = useState('work');
    const [documentFile, setDocumentFile] = useState(null);
    const [contribForm, setContribForm] = useState({
      title: '', work_type: 'thesis', work_stage: 'completed', abstract: '', methodology_summary: '', university_id: '', department_id: '',
      batch: '2021', completion_year: '2025', supervisor_name: '', repository_url: '', authors_text: '',
      venue_name: '', doi: '', paper_url: '', isbn: '', authors: '', publisher: '', resource_url: '', license_type: 'open_access',
      problem_statement: '', proposed_approach: '', difficulty_level: 'intermediate', target_degree: 'undergraduate', research_area_id: '',
      research_area_ids: [], technology_ids: [],
    });

    const notify = useCallback((message, type = 'success') => {
      setToast({ message, type });
      setTimeout(() => setToast(null), 4500);
    }, []);

    const navigateTo = useCallback((targetPage, extra = {}) => {
      setPage(targetPage);
      setMobileMenu(false);
      if (extra.workspaceTab) setWorkspaceTab(extra.workspaceTab);
      if (targetPage === 'university_portal' && extra.slug) {
        setPortalSlug(extra.slug);
        setPortalDeptId(extra.departmentId || '');
        setPortalStage('');
        const nextPath = `/universities/${encodeURIComponent(extra.slug)}`;
        if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
      } else {
        setPortalSlug(null);
        const nextPath = PAGE_PATHS[targetPage] || '/';
        if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, []);

    useEffect(() => {
      const onPop = () => {
        const parsed = parseRoute();
        setPage(parsed.page);
        setPortalSlug(parsed.slug);
      };
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }, []);

    const loadPublicCatalog = useCallback(async (activeToken = null) => {
      try {
        const [opts, pl] = await Promise.all([
          apiFetch('/auth/options'),
          apiFetch('/subscriptions/plans'),
        ]);
        setAuthOptions(opts);
        setPlans(pl.data || []);

        const t = activeToken || token;
        if (!t) return;

        const [tax, p, b, i] = await Promise.all([
          apiFetch('/taxonomy', {}, t),
          apiFetch('/papers', {}, t),
          apiFetch('/books', {}, t),
          apiFetch('/ideas', {}, t),
        ]);
        setTaxonomy(tax);
        setPapers(p.data || []);
        setBooks(b.data || []);
        setIdeas(i.data || []);
      } catch (e) {
        if (e.status !== 401) notify(e.message, 'error');
      }
    }, [notify, token]);

    const loadWorks = useCallback(async () => {
      if (!token) return;
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await apiFetch(`/works?${params.toString()}`, {}, token);
      setWorks(res.data || []);
    }, [filters, token]);

    const loadPortal = useCallback(async () => {
      if (!portalSlug || !token) return;
      try {
        const data = await apiFetch(`/universities/${encodeURIComponent(portalSlug)}`, {}, token);
        setPortalData(data);
        const params = new URLSearchParams({ university_id: String(data.university.id) });
        if (portalDeptId) params.set('department_id', String(portalDeptId));
        if (portalStage) params.set('work_stage', portalStage);
        const w = await apiFetch(`/works?${params.toString()}`, {}, token);
        setPortalWorks(w.data || []);
      } catch (e) {
        if (e.status !== 401) notify(e.message, 'error');
      }
    }, [portalSlug, portalDeptId, portalStage, token, notify]);

    const loadUserContext = useCallback(async (activeToken) => {
      if (!activeToken) {
        setUser(null);
        setMyWorks([]);
        setCollections([]);
        setSubscriptions([]);
        setTransactions([]);
        setModQueue([]);
        setPendingUsers([]);
        setBooting(false);
        return;
      }
      setBooting(true);
      try {
        const me = await apiFetch('/auth/me', {}, activeToken);
        setUser(me.user);
        setProfileForm({
          name: me.user.name || '',
          email: me.user.email || '',
          department_id: String(me.user.department_id || ''),
          batch: me.user.batch || '',
          bio: me.user.bio || '',
          orcid_or_scholar_url: me.user.orcid_or_scholar_url || '',
          saving: false,
        });
        setContribForm((f) => ({
          ...f,
          university_id: f.university_id || String(me.user.university_id || ''),
          department_id: f.department_id || String(me.user.department_id || ''),
          batch: f.batch || me.user.batch || '2021',
          authors_text: f.authors_text || me.user.name || '',
        }));
        const requests = [
          loadPublicCatalog(activeToken),
          apiFetch('/collections', {}, activeToken).then((col) => setCollections(col.data || [])),
          apiFetch('/works?mine=1', {}, activeToken).then((mw) => setMyWorks(mw.data || [])),
          apiFetch('/subscriptions', {}, activeToken).then((s) => {
            setSubscriptions(s.subscriptions || []);
            setTransactions(s.transactions || []);
          }),
        ];
        if (['supervisor', 'moderator', 'admin'].includes(me.user.role)) {
          requests.push(apiFetch('/moderation/queue', {}, activeToken).then((q) => setModQueue(q.data || [])));
          requests.push(apiFetch('/moderation/users', {}, activeToken).then((u) => setPendingUsers(u.data || [])));
        } else {
          setModQueue([]);
          setPendingUsers([]);
        }
        await Promise.all(requests);
      } catch (err) {
        localStorage.removeItem('ur_token');
        setToken('');
        setUser(null);
      } finally {
        setBooting(false);
      }
    }, [loadPublicCatalog]);

    useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      const oauthToken = params.get('oauth_token');
      const oauthError = params.get('oauth_error');
      if (oauthToken) {
        localStorage.setItem('ur_token', oauthToken);
        setToken(oauthToken);
        window.history.replaceState({}, document.title, window.location.pathname || '/');
        notify('Signed in successfully via OAuth!');
      } else if (oauthError) {
        window.history.replaceState({}, document.title, window.location.pathname || '/');
        notify(oauthError, 'error');
      }
      loadPublicCatalog();
    }, [loadPublicCatalog, notify]);

    useEffect(() => { loadWorks().catch(() => {}); }, [loadWorks]);
    useEffect(() => { loadPortal(); }, [loadPortal]);
    useEffect(() => { loadUserContext(token); }, [token, loadUserContext]);

    function requireVerifiedAuth(actionLabel = 'continue') {
      if (user) return true;
      setAuthMode('login');
      setAuthModal(true);
      notify(`Please sign in with your University & Student ID to ${actionLabel}.`, 'error');
      return false;
    }

    function openCheckout(preset = {}) {
      if (!requireVerifiedAuth('subscribe to a cross-university department')) return;
      setCheckoutForm((f) => ({
        ...f,
        plan_type: preset.plan_type || 'single_department',
        billing_cycle: preset.billing_cycle || 'monthly',
        university_id: preset.university_id ? String(preset.university_id) : f.university_id,
        department_id: preset.department_id ? String(preset.department_id) : f.department_id,
      }));
      setCheckoutModal(true);
    }

    async function handleCheckoutSubmit(e) {
      e.preventDefault();
      setCheckoutLoading(true);
      try {
        const res = await apiFetch('/subscriptions/checkout', {
          method: 'POST',
          body: JSON.stringify({
            plan_type: checkoutForm.plan_type,
            billing_cycle: checkoutForm.billing_cycle,
            university_id: checkoutForm.university_id ? Number(checkoutForm.university_id) : null,
            department_id: checkoutForm.department_id ? Number(checkoutForm.department_id) : null,
            payment_method: checkoutForm.payment_method,
            payer_account: checkoutForm.payer_account,
          }),
        }, token);
        setCheckoutModal(false);
        notify(res.message);
        await Promise.all([loadUserContext(token), loadWorks(), loadPortal()]);
        if (selectedWork) {
          const fresh = await apiFetch(`/works/${selectedWork.id}`, {}, token);
          setSelectedWork(fresh.data);
        }
      } catch (err) {
        notify(err.message, 'error');
      } finally {
        setCheckoutLoading(false);
      }
    }

    async function handleDownloadDocument(work) {
      if (!requireVerifiedAuth('download full thesis/project PDF reports')) return;
      try {
        const res = await fetch(`${getApiBase()}/works/${work.id}/download`, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (err.subscription_required) {
            openCheckout({ plan_type: 'single_department', university_id: work.university_id, department_id: work.department_id });
          }
          notify(err.message || 'Unable to download report.', 'error');
          return;
        }
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = work.document_original_name || `${work.slug}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function handleDemoLogin(role) {
      setAuthLoading(true);
      try {
        const res = await apiFetch('/auth/demo-login', { method: 'POST', body: JSON.stringify({ role }) });
        localStorage.setItem('ur_token', res.token);
        setToken(res.token);
        setAuthModal(false);
        notify(`Signed in as ${res.user.name} (${res.user.university?.short_name || res.user.role})`);
      } catch (e) {
        notify(e.message, 'error');
      } finally {
        setAuthLoading(false);
      }
    }

    async function handleRequestPasswordChangeCode() {
      setPwdForm((f) => ({ ...f, loading: true }));
      try {
        const res = await apiFetch('/auth/change-password/request', { method: 'POST' }, token);
        setPwdForm((f) => ({ ...f, codeSent: true, loading: false }));
        notify(res.message);
      } catch (e) {
        setPwdForm((f) => ({ ...f, loading: false }));
        notify(e.message, 'error');
      }
    }

    async function handleConfirmPasswordChange(e) {
      e.preventDefault();
      setPwdForm((f) => ({ ...f, loading: true }));
      try {
        const res = await apiFetch('/auth/change-password/confirm', {
          method: 'POST',
          body: JSON.stringify({ code: pwdForm.code.trim(), password: pwdForm.password }),
        }, token);
        setPwdForm({ code: '', password: '', codeSent: false, loading: false });
        notify(res.message);
      } catch (err) {
        setPwdForm((f) => ({ ...f, loading: false }));
        notify(err.message, 'error');
      }
    }

    async function handleUpdateProfile(e) {
      e.preventDefault();
      setProfileForm((f) => ({ ...f, saving: true }));
      try {
        const res = await apiFetch('/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            name: profileForm.name,
            email: profileForm.email,
            department_id: profileForm.department_id ? Number(profileForm.department_id) : null,
            batch: profileForm.batch || null,
            bio: profileForm.bio || null,
            orcid_or_scholar_url: profileForm.orcid_or_scholar_url || null,
          }),
        }, token);
        setUser(res.user);
        setProfileForm((f) => ({ ...f, saving: false }));
        notify(res.message);
      } catch (err) {
        setProfileForm((f) => ({ ...f, saving: false }));
        notify(err.message, 'error');
      }
    }

    async function handleAuthSubmit(e) {
      e.preventDefault();
      setAuthLoading(true);
      try {
        if (authMode === 'login') {
          const body = loginMethod === 'student_id'
            ? { university_id: Number(authForm.university_id), student_id_number: authForm.student_id_number, password: authForm.password }
            : { email: authForm.email, password: authForm.password };
          const res = await apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body) });
          localStorage.setItem('ur_token', res.token);
          setToken(res.token);
          setAuthModal(false);
          notify(`Welcome back, ${res.user.name}!`);
        } else if (authMode === 'register') {
          const res = await apiFetch('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
              name: authForm.name,
              email: authForm.email,
              password: authForm.password,
              university_id: Number(authForm.university_id),
              department_id: Number(authForm.department_id),
              batch: authForm.batch || null,
              student_id_number: authForm.student_id_number,
              bio: authForm.bio || null,
            }),
          });
          if (res.token) {
            localStorage.setItem('ur_token', res.token);
            setToken(res.token);
            setAuthModal(false);
            notify(res.message);
          } else {
            setAuthMode('verify');
            notify(res.message);
          }
        } else if (authMode === 'verify') {
          const res = await apiFetch('/auth/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ email: authForm.email, code: authForm.otp.trim() }),
          });
          localStorage.setItem('ur_token', res.token);
          setToken(res.token);
          setAuthModal(false);
          setAuthForm((f) => ({ ...f, otp: '' }));
          notify(res.message || 'Email verified!');
        } else if (authMode === 'forgot') {
          const res = await apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: authForm.email }) });
          setAuthMode('reset');
          notify(res.message);
        } else if (authMode === 'reset') {
          const res = await apiFetch('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email: authForm.email, code: authForm.otp.trim(), password: authForm.password }),
          });
          setAuthMode('login');
          setAuthForm((f) => ({ ...f, otp: '', password: '' }));
          notify(res.message);
        }
      } catch (err) {
        if (err?.data?.verification_required) {
          setAuthForm((f) => ({ ...f, email: err.data.email || f.email }));
          setAuthMode('verify');
          notify(err.message, 'error');
        } else {
          notify(err.message, 'error');
        }
      } finally {
        setAuthLoading(false);
      }
    }

    async function handleResendOtp() {
      if (!authForm.email) return;
      setAuthLoading(true);
      try {
        const res = await apiFetch('/auth/resend-otp', { method: 'POST', body: JSON.stringify({ email: authForm.email }) });
        if (res.already_verified) setAuthMode('login');
        notify(res.message);
      } catch (e) {
        notify(e.message, 'error');
      } finally {
        setAuthLoading(false);
      }
    }

    async function handleRequestPasswordChangeCode() {
      setPwdForm((f) => ({ ...f, loading: true }));
      try {
        const res = await apiFetch('/auth/change-password/request', { method: 'POST' }, token);
        setPwdForm((f) => ({ ...f, codeSent: true, loading: false }));
        notify(res.message);
      } catch (e) {
        setPwdForm((f) => ({ ...f, loading: false }));
        notify(e.message, 'error');
      }
    }

    async function handleConfirmPasswordChange(e) {
      e.preventDefault();
      setPwdForm((f) => ({ ...f, loading: true }));
      try {
        const res = await apiFetch('/auth/change-password/confirm', {
          method: 'POST',
          body: JSON.stringify({ code: pwdForm.code.trim(), password: pwdForm.password }),
        }, token);
        setPwdForm({ code: '', password: '', codeSent: false, loading: false });
        notify(res.message);
      } catch (err) {
        setPwdForm((f) => ({ ...f, loading: false }));
        notify(err.message, 'error');
      }
    }

    async function handleUpdateProfile(e) {
      e.preventDefault();
      setProfileForm((f) => ({ ...f, saving: true }));
      try {
        const res = await apiFetch('/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            name: profileForm.name,
            email: profileForm.email,
            department_id: profileForm.department_id ? Number(profileForm.department_id) : null,
            batch: profileForm.batch || null,
            bio: profileForm.bio || null,
            orcid_or_scholar_url: profileForm.orcid_or_scholar_url || null,
          }),
        }, token);
        setUser(res.user);
        setProfileForm((f) => ({ ...f, saving: false }));
        notify(res.message);
      } catch (err) {
        setProfileForm((f) => ({ ...f, saving: false }));
        notify(err.message, 'error');
      }
    }

    async function handleLogout() {
      if (token) await apiFetch('/auth/logout', { method: 'POST' }, token).catch(() => {});
      localStorage.removeItem('ur_token');
      setToken('');
      setUser(null);
      if (page === 'workspace') navigateTo('home');
      notify('Signed out.');
    }

    async function saveToCollection(resourceType, resourceId) {
      if (!requireVerifiedAuth('save resources to your collection')) return;
      try {
        const personalNotes = window.prompt('Optional reading note (leave blank to skip):') || '';
        await apiFetch('/collections/items', {
          method: 'POST',
          body: JSON.stringify({ resource_type: resourceType, resource_id: resourceId, personal_notes: personalNotes || null }),
        }, token);
        notify('Saved to your personal collection!');
        loadUserContext(token);
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function removeCollectionItem(itemId) {
      try {
        await apiFetch(`/collections/items/${itemId}`, { method: 'DELETE' }, token);
        notify('Removed from collection.');
        loadUserContext(token);
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function handleUpvoteIdea(ideaId) {
      if (!requireVerifiedAuth('upvote research ideas')) return;
      try {
        await apiFetch(`/ideas/${ideaId}/upvote`, { method: 'POST' }, token);
        loadPublicCatalog();
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function handleClaimIdea(idea) {
      if (!requireVerifiedAuth('claim or update an idea status')) return;
      const next = idea.claim_status === 'open' ? 'in_progress' : (idea.claim_status === 'in_progress' ? 'completed' : 'open');
      try {
        await apiFetch(`/ideas/${idea.id}/claim`, { method: 'PATCH', body: JSON.stringify({ claim_status: next }) }, token);
        notify(`Idea status updated to ${next.replace('_', ' ')}.`);
        loadPublicCatalog();
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function runSimilarityCheck(e) {
      e.preventDefault();
      if (!requireVerifiedAuth('run topic similarity detection')) return;
      if (!simForm.title.trim()) return;
      setSimLoading(true);
      try {
        const res = await apiFetch('/similarity/check', { method: 'POST', body: JSON.stringify(simForm) }, token);
        setSimResult(res);
      } catch (e) {
        notify(e.message, 'error');
      } finally {
        setSimLoading(false);
      }
    }

    async function sendAiMessage(customPrompt = null) {
      if (!requireVerifiedAuth('chat with the AI Research Advisor')) return;
      const text = (customPrompt !== null ? customPrompt : aiInput).trim();
      if (!text || aiLoading) return;

      const historyPayload = aiMessages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const nextMessages = [...aiMessages, { role: 'user', content: text }];
      setAiMessages(nextMessages);
      if (customPrompt === null) setAiInput('');
      setAiLoading(true);

      try {
        const res = await apiFetch('/ai/chat', { method: 'POST', body: JSON.stringify({ message: text, history: historyPayload }) }, token);
        setAiMessages([...nextMessages, { role: 'assistant', content: res.reply }]);
        setAiMeta({ provider: res.provider || '', llm_configured: Boolean(res.llm_configured), matches: res.matches || [] });
      } catch (e) {
        notify(e.message, 'error');
      } finally {
        setAiLoading(false);
      }
    }

    function startEditWork(work) {
      setContribType('work');
      setEditingWorkId(work.id);
      setDocumentFile(null);
      setContribForm({
        ...contribForm,
        title: work.title || '',
        work_type: work.work_type || 'thesis',
        work_stage: work.work_stage || 'completed',
        abstract: work.abstract || '',
        methodology_summary: work.methodology_summary || '',
        university_id: String(work.university_id || ''),
        department_id: String(work.department_id || ''),
        batch: work.batch || '',
        completion_year: String(work.completion_year || 2025),
        supervisor_name: work.supervisor_name || '',
        repository_url: work.repository_url || '',
        authors_text: (work.authors || []).map((a) => a.author_name).join(', '),
      });
      setWorkspaceTab('submit');
    }

    async function handleContributeSubmit(e) {
      e.preventDefault();
      if (!requireVerifiedAuth('upload reports or submit research')) return;
      try {
        if (contribType === 'work') {
          const fd = new FormData();
          fd.append('title', contribForm.title);
          fd.append('work_type', contribForm.work_type);
          fd.append('work_stage', contribForm.work_stage || 'completed');
          fd.append('abstract', contribForm.abstract);
          if (contribForm.methodology_summary) fd.append('methodology_summary', contribForm.methodology_summary);
          fd.append('university_id', String(contribForm.university_id));
          fd.append('department_id', String(contribForm.department_id));
          if (contribForm.batch) fd.append('batch', contribForm.batch);
          fd.append('completion_year', String(contribForm.completion_year));
          if (contribForm.supervisor_name) fd.append('supervisor_name', contribForm.supervisor_name);
          if (contribForm.repository_url) fd.append('repository_url', contribForm.repository_url);
          fd.append('submit_for_review', '1');
          contribForm.authors_text.split(',').map((s) => s.trim()).filter(Boolean).forEach((a) => fd.append('authors[]', a));
          if (documentFile) fd.append('document', documentFile);

          if (editingWorkId) {
            fd.append('_method', 'PATCH');
            await apiFetch(`/works/${editingWorkId}`, { method: 'POST', body: fd }, token);
            notify('Submission updated and resubmitted for verification!');
            setEditingWorkId(null);
          } else {
            await apiFetch('/works', { method: 'POST', body: fd }, token);
            notify('Report/Thesis uploaded and submitted for verification!');
          }
          setDocumentFile(null);
        } else if (contribType === 'idea') {
          await apiFetch('/ideas', {
            method: 'POST',
            body: JSON.stringify({
              title: contribForm.title,
              problem_statement: contribForm.problem_statement,
              proposed_approach: contribForm.proposed_approach || null,
              difficulty_level: contribForm.difficulty_level,
              target_degree: contribForm.target_degree,
              research_area_id: Number(contribForm.research_area_id),
              department_id: contribForm.department_id ? Number(contribForm.department_id) : null,
            }),
          }, token);
          notify('Research idea submitted!');
        } else if (contribType === 'paper') {
          await apiFetch('/papers', {
            method: 'POST',
            body: JSON.stringify({
              title: contribForm.title,
              abstract: contribForm.abstract,
              authors: contribForm.authors_text.split(',').map((s) => s.trim()).filter(Boolean),
              venue_name: contribForm.venue_name || null,
              publication_year: Number(contribForm.completion_year),
              doi: contribForm.doi || null,
              paper_url: contribForm.paper_url || null,
              university_id: contribForm.university_id ? Number(contribForm.university_id) : null,
              department_id: contribForm.department_id ? Number(contribForm.department_id) : null,
            }),
          }, token);
          notify('Research paper submitted!');
        } else if (contribType === 'book') {
          await apiFetch('/books', {
            method: 'POST',
            body: JSON.stringify({
              title: contribForm.title,
              authors: contribForm.authors,
              isbn: contribForm.isbn || null,
              publisher: contribForm.publisher || null,
              publication_year: contribForm.completion_year ? Number(contribForm.completion_year) : null,
              description: contribForm.abstract,
              resource_url: contribForm.resource_url || null,
              license_type: contribForm.license_type,
              department_id: contribForm.department_id ? Number(contribForm.department_id) : null,
            }),
          }, token);
          notify('Book resource submitted!');
        }

        setContribForm((f) => ({ ...f, title: '', abstract: '', methodology_summary: '', problem_statement: '', proposed_approach: '' }));
        loadPublicCatalog();
        loadWorks();
        loadPortal();
        loadUserContext(token);
      } catch (err) {
        notify(err.message, 'error');
      }
    }

    async function handleModerate(type, id, action) {
      try {
        const comments = window.prompt(`Optional review notes for "${action}":`) || '';
        await apiFetch(`/moderation/${type}/${id}/review`, { method: 'POST', body: JSON.stringify({ action, comments: comments || null }) }, token);
        notify(`Submission ${action === 'approve' ? 'approved & published' : 'updated'}!`);
        loadPublicCatalog();
        loadWorks();
        loadPortal();
        loadUserContext(token);
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function handleVerifyAcademicUser(userId) {
      try {
        const res = await apiFetch(`/moderation/users/${userId}/verify-academic`, { method: 'POST' }, token);
        notify(res.message);
        loadUserContext(token);
      } catch (e) {
        notify(e.message, 'error');
      }
    }

    async function copyText(text, label) {
      try {
        await navigator.clipboard.writeText(text);
        notify(`${label} copied to clipboard!`);
      } catch {
        notify('Copy failed—please copy manually.', 'error');
      }
    }

    useEffect(() => {
      if (!introSplash) return;
      const t = setTimeout(() => {
        setIntroSplash(false);
        sessionStorage.setItem('ur_intro_seen', '1');
      }, 2200);
      return () => clearTimeout(t);
    }, [introSplash]);

    useEffect(() => {
      if (!motionStudio.open || !motionStudio.loop) return;
      const t = setInterval(() => {
        setMotionStudio((m) => ({ ...m, key: m.key + 1 }));
      }, 4200);
      return () => clearInterval(t);
    }, [motionStudio.open, motionStudio.loop]);

    function renderWorkCard(w) {
      return h('article', { key: w.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm ur-card-interactive ur-animate-fade-up flex flex-col justify-between gap-4' },
        h('div', { className: 'space-y-2.5' },
          h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
            h('div', { className: 'flex flex-wrap gap-1.5' },
              h(Badge, { tone: w.work_stage === 'ongoing' ? 'amber' : 'emerald' }, w.work_stage === 'ongoing' ? 'ONGOING' : 'COMPLETED'),
              h(Badge, { tone: 'sky' }, (w.work_type || 'thesis').toUpperCase()),
              w.university && h(Badge, { tone: 'indigo' }, w.university.short_name),
              w.department && h(Badge, { tone: 'slate' }, `${w.department.short_name} · ${w.completion_year}`),
              w.has_document && h(Badge, { tone: 'emerald' }, 'PDF')
            ),
            w.is_locked
              ? h(Badge, { tone: 'rose' }, '🔒 Dept Pass')
              : h(Badge, { tone: 'emerald' }, w.access_reason === 'own_university_free' ? 'Free (Your Uni)' : 'Unlocked')
          ),
          h('h3', { onClick: () => setSelectedWork(w), className: 'text-base font-bold text-slate-900 hover:text-emerald-700 cursor-pointer' }, w.title),
          h('p', { className: 'text-sm text-slate-600 line-clamp-3' }, w.abstract),
          h('div', { className: 'flex flex-wrap gap-1.5 pt-1' },
            (w.technologies || []).map((t) => h(Badge, { key: t.id, tone: 'slate' }, t.name))
          )
        ),
        h('div', { className: 'flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 gap-2' },
          h('span', { className: 'font-medium text-slate-700 truncate' }, (w.authors || []).map((a) => a.author_name).join(', ')),
          h('div', { className: 'flex items-center gap-2 shrink-0' },
            w.is_locked
              ? h('button', {
                  onClick: () => openCheckout({ plan_type: 'single_department', university_id: w.university_id, department_id: w.department_id }),
                  className: 'px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 font-semibold text-amber-900',
                }, 'Unlock ৳29')
              : h('button', { onClick: () => setSelectedWork(w), className: 'px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-medium text-slate-700' }, 'Read & Cite'),
            h('button', { onClick: () => saveToCollection('work', w.id), className: 'px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 font-medium text-emerald-700' }, '+ Save')
          )
        )
      );
    }

    const stats = taxonomy.stats || {};
    const totalSavedCount = collections.reduce((acc, c) => acc + (c.items ? c.items.length : 0), 0);
    const activeSubsCount = subscriptions.filter((s) => s.status === 'active').length;

    const filteredUniversities = taxonomy.universities.filter((u) => {
      if (uniSearch && !`${u.name} ${u.short_name}`.toLowerCase().includes(uniSearch.toLowerCase())) return false;
      if (uniTypeFilter && u.type !== uniTypeFilter) return false;
      return true;
    });

    const filteredIdeas = ideas.filter((idea) => {
      if (ideaFilter.q && !`${idea.title} ${idea.problem_statement}`.toLowerCase().includes(ideaFilter.q.toLowerCase())) return false;
      if (ideaFilter.difficulty_level && idea.difficulty_level !== ideaFilter.difficulty_level) return false;
      if (ideaFilter.target_degree && idea.target_degree !== ideaFilter.target_degree) return false;
      if (ideaFilter.research_area_id && String(idea.research_area_id) !== String(ideaFilter.research_area_id)) return false;
      return true;
    });

    const filteredPapers = papers.filter((p) => !libraryFilter.q || `${p.title} ${p.abstract} ${p.venue_name || ''}`.toLowerCase().includes(libraryFilter.q.toLowerCase()));
    const filteredBooks = books.filter((b) => {
      if (libraryFilter.q && !`${b.title} ${b.authors} ${b.description}`.toLowerCase().includes(libraryFilter.q.toLowerCase())) return false;
      if (libraryFilter.license_type && b.license_type !== libraryFilter.license_type) return false;
      return true;
    });

    const selectedCheckoutPlan = plans.find((p) => p.plan_type === checkoutForm.plan_type && p.billing_cycle === checkoutForm.billing_cycle) || plans[0];

    const navLinks = [
      ['home', 'Home'],
      ['universities', `Universities (${taxonomy.universities.length || 29})`],
      ['archive', 'Theses & Projects'],
      ['ideas', 'Idea Bank'],
      ['library', 'Books & Papers'],
      ['pricing', 'Plans'],
      ['ai', 'AI Advisor'],
    ];

    function saveServerUrl(e) {
      e.preventDefault();
      const cleaned = (serverUrlInput || '').trim().replace(/\/+$/, '');
      if (!cleaned) return;
      localStorage.setItem('ur_server_url', cleaned);
      setServerModal(false);
      notify(`Server updated to ${cleaned}. Reloading...`);
      setTimeout(() => window.location.reload(), 500);
    }

    async function handleBiometricLogin() {
      if (!window.URNative || !window.URNative.verifyBiometric) {
        notify('Biometric login is available in the UniResearch BD Android App.', 'error');
        return;
      }
      const savedToken = localStorage.getItem('ur_bio_token');
      if (!savedToken) {
        notify('Sign in once with Student ID and enable Fingerprint Login in Edit Profile first.', 'error');
        return;
      }
      try {
        await window.URNative.verifyBiometric('Unlock UniResearch BD with your fingerprint');
        localStorage.setItem('ur_token', savedToken);
        setToken(savedToken);
        setBooting(true);
        await loadUserContext(savedToken);
        setBooting(false);
        notify('Signed in with Fingerprint!');
      } catch (err) {
        notify(err?.message || 'Fingerprint authentication cancelled.', 'error');
      }
    }

    async function handleToggleBiometric() {
      if (!window.URNative || !window.URNative.verifyBiometric) {
        notify('Biometric hardware is available in the Android APK.', 'error');
        return;
      }
      if (bioEnabled) {
        localStorage.removeItem('ur_bio_enabled');
        localStorage.removeItem('ur_bio_token');
        setBioEnabled(false);
        notify('Fingerprint Login disabled.');
        return;
      }
      try {
        await window.URNative.verifyBiometric('Confirm fingerprint to enable quick sign-in');
        localStorage.setItem('ur_bio_enabled', '1');
        if (token) localStorage.setItem('ur_bio_token', token);
        setBioEnabled(true);
        notify('Fingerprint Login enabled for this device!');
      } catch (err) {
        notify(err?.message || 'Could not enable fingerprint login.', 'error');
      }
    }

    async function handleEnablePush() {
      if (!window.URNative || !window.URNative.enableNotifications) {
        notify('Push notifications are available in the Android APK.', 'error');
        return;
      }
      try {
        const res = await window.URNative.enableNotifications();
        setPushStatus(res || 'Enabled');
        notify('Android Notifications enabled! Check your status bar.');
      } catch (err) {
        notify(err?.message || 'Notification permission denied.', 'error');
      }
    }

    async function handleCaptureCamera() {
      if (!window.URNative || !window.URNative.capturePhoto) {
        notify('Native Camera capture is available in the Android APK.', 'error');
        return;
      }
      try {
        const dataUrl = await window.URNative.capturePhoto();
        if (dataUrl) {
          setCameraPhoto(dataUrl);
          notify('Photo captured via Android Camera!');
        }
      } catch (err) {
        notify(err?.message || 'Camera capture cancelled.', 'error');
      }
    }

    const toastEl = toast && h('div', {
      className: `fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-xl text-sm font-semibold text-white max-w-md ${toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-700'}`,
    }, toast.message);

    const apkPopupEl = !IS_NATIVE_APP && (
      apkPopupOpen
        ? h('div', {
            className: 'fixed top-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] bg-white border border-emerald-200 rounded-2xl shadow-2xl p-4 space-y-2.5 animate-fade-in',
          },
            h('div', { className: 'flex items-start justify-between gap-2' },
              h('div', { className: 'flex items-center gap-2.5' },
                h('div', { className: 'w-10 h-10 rounded-xl bg-emerald-700 text-white font-extrabold flex items-center justify-center text-sm shrink-0 shadow-sm' }, 'APK'),
                h('div', null,
                  h('div', { className: 'text-xs font-extrabold text-slate-900 leading-tight' }, 'Install UniResearch BD App'),
                  h('div', { className: 'text-[11px] text-emerald-700 font-semibold' }, 'Official Android .apk · Free')
                )
              ),
              h('button', {
                type: 'button',
                'aria-label': 'Dismiss Android app notification',
                onClick: () => {
                  setApkPopupOpen(false);
                  localStorage.setItem('ur_apk_popup_dismissed', '1');
                },
                className: 'text-slate-400 hover:text-slate-700 text-xs font-bold px-1.5 py-0.5 rounded-lg hover:bg-slate-100',
              }, '✕')
            ),
            h('p', { className: 'text-[11px] text-slate-600 leading-relaxed' }, 'Get faster access on Android with Push Alerts, Fingerprint Login, and Camera Capture for thesis notes & Student ID.'),
            h('div', { className: 'flex flex-wrap gap-1' },
              ['Push Alerts', 'Fingerprint', 'Camera'].map((f) =>
                h('span', { key: f, className: 'px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold' }, f)
              )
            ),
            h('div', { className: 'flex items-center gap-2 pt-1' },
              h('a', {
                href: '/download/android-apk',
                download: 'UniResearch-BD.apk',
                className: 'flex-1 text-center py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm transition',
              }, 'Download Android APK'),
              h('button', {
                type: 'button',
                onClick: () => {
                  setApkPopupOpen(false);
                  localStorage.setItem('ur_apk_popup_dismissed', '1');
                },
                className: 'px-2.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-[11px] font-semibold',
              }, 'Later')
            )
          )
        : h('button', {
            type: 'button',
            onClick: () => {
              setApkPopupOpen(true);
              localStorage.removeItem('ur_apk_popup_dismissed');
            },
            className: 'fixed top-20 right-4 z-40 px-3 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-lg flex items-center gap-1.5',
          }, '📱 Get Android APK')
    );

    const motionStudioEl = (introSplash || motionStudio.open) && h('div', {
      className: `fixed inset-0 z-[70] flex flex-col items-center justify-center p-6 transition-colors duration-500 overflow-hidden ${(introSplash || motionStudio.theme === 'dark') ? 'bg-gradient-to-br from-emerald-950 via-[#0b3f2e] to-slate-950 text-white' : 'bg-gradient-to-br from-white via-emerald-50 to-emerald-100/70 text-emerald-950'}`,
    },
      h('div', { className: 'absolute w-[460px] h-[460px] rounded-full blur-3xl pointer-events-none ur-aurora', style: { background: (introSplash || motionStudio.theme === 'dark') ? 'radial-gradient(circle, rgba(16,185,129,0.38) 0%, rgba(245,158,11,0.14) 50%, transparent 72%)' : 'radial-gradient(circle, rgba(16,185,129,0.2) 0%, rgba(245,158,11,0.12) 50%, transparent 72%)' } }),
      introSplash && h('button', {
        type: 'button',
        onClick: () => { setIntroSplash(false); sessionStorage.setItem('ur_intro_seen', '1'); },
        className: 'absolute top-5 right-5 z-10 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-emerald-100',
      }, 'Skip Intro →'),
      motionStudio.open && !motionStudio.hideUi && h('button', {
        type: 'button',
        onClick: () => setMotionStudio((m) => ({ ...m, open: false, loop: false })),
        className: `absolute top-5 right-5 z-10 px-3.5 py-1.5 rounded-full text-xs font-bold border ${motionStudio.theme === 'dark' ? 'bg-white/10 hover:bg-white/20 border-white/20 text-white' : 'bg-emerald-950/10 hover:bg-emerald-950/20 border-emerald-900/20 text-emerald-950'}`,
      }, '✕ Close Studio'),

      h('div', { key: motionStudio.key, className: 'relative z-10 flex flex-col items-center text-center' },
        h('div', { className: 'relative w-72 h-72 sm:w-80 sm:h-80 flex flex-col items-center justify-center' },
          h('svg', { className: 'absolute inset-0 w-full h-full pointer-events-none', viewBox: '0 0 340 340' },
            h('circle', { cx: 170, cy: 170, r: 152, fill: 'none', stroke: (introSplash || motionStudio.theme === 'dark') ? 'rgba(167,243,208,0.32)' : 'rgba(6,78,59,0.2)', strokeWidth: 1.3, className: 'ur-orbit-draw' }),
            h('circle', { cx: 170, cy: 170, r: 140, fill: 'none', stroke: (introSplash || motionStudio.theme === 'dark') ? 'rgba(251,191,36,0.3)' : 'rgba(217,119,6,0.26)', strokeWidth: 1, strokeDasharray: '4 10', className: 'ur-spin-slow' })
          ),
          h(BrandEmblemSvg, { size: (!introSplash && motionStudio.mode === 'icon') ? 148 : 112, dark: (introSplash || motionStudio.theme === 'dark'), animate: true }),
          (introSplash || motionStudio.mode === 'full') && h('div', { className: 'mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight ur-animate-pop', style: { animationDelay: '0.45s' } },
            'UniResearch ',
            h('span', { className: 'text-amber-400' }, 'BD')
          )
        ),
        h('div', {
          className: `mt-4 ur-animate-fade-up ${(!introSplash && motionStudio.lang === 'bn') ? 'text-base sm:text-lg font-bold tracking-normal' : 'text-xs sm:text-sm font-bold tracking-[0.22em] uppercase'} ${(introSplash || motionStudio.theme === 'dark') ? 'text-emerald-100/90' : 'text-emerald-900/80'}`,
          style: { animationDelay: '0.75s' },
        }, (!introSplash && motionStudio.lang === 'bn') ? 'বাংলাদেশের সব বিশ্ববিদ্যালয়ের গবেষণা এক প্ল্যাটফর্মে' : 'DISCOVER • RESEARCH • INNOVATE'),
        h('div', {
          className: `mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold border ur-animate-fade-up ${(introSplash || motionStudio.theme === 'dark') ? 'bg-white/10 border-emerald-200/20 text-emerald-200' : 'bg-emerald-900/5 border-emerald-900/15 text-emerald-800'}`,
          style: { animationDelay: '0.95s' },
        },
          h('span', { className: 'w-2 h-2 rounded-full bg-amber-400 animate-pulse' }),
          'uniresearch.bd · 29+ Bangladeshi Universities'
        )
      ),

      motionStudio.open && !motionStudio.hideUi && h('div', { className: 'fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-slate-900/85 backdrop-blur-md border border-white/15 shadow-2xl' },
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, key: m.key + 1 })), className: 'px-3 py-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold' }, '↻ Replay'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, theme: 'dark' })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.theme === 'dark' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'Dark'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, theme: 'light' })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.theme === 'light' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'Light'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, mode: 'full', key: m.key + 1 })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.mode === 'full' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'Full Logo'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, mode: 'icon', key: m.key + 1 })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.mode === 'icon' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'Icon'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, lang: 'en', key: m.key + 1 })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.lang === 'en' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'EN'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, lang: 'bn', key: m.key + 1 })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.lang === 'bn' ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, 'বাংলা'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, loop: !m.loop })), className: `px-3 py-1 rounded-full text-xs font-bold ${motionStudio.loop ? 'bg-emerald-600 text-white' : 'text-slate-200 hover:bg-white/10'}` }, motionStudio.loop ? 'Loop On' : 'Loop Off'),
        h('button', { type: 'button', onClick: () => setMotionStudio((m) => ({ ...m, hideUi: true })), className: 'px-3 py-1 rounded-full text-xs font-bold text-slate-200 hover:bg-white/10' }, 'Hide UI')
      ),
      motionStudio.open && motionStudio.hideUi && h('button', {
        type: 'button',
        onClick: () => setMotionStudio((m) => ({ ...m, hideUi: false })),
        className: 'fixed bottom-4 right-4 z-20 px-3 py-1.5 rounded-full bg-slate-900/70 text-white text-xs font-bold',
      }, 'Show Controls')
    );

    const serverModalEl = serverModal && h('div', { className: 'fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4', onClick: () => setServerModal(false) },
      h('div', { className: 'bg-white rounded-2xl max-w-sm w-full p-5 space-y-3 shadow-2xl', onClick: (e) => e.stopPropagation() },
        h('div', { className: 'flex items-center justify-between' },
          h('h3', { className: 'text-sm font-extrabold text-slate-900' }, 'API Server Connection'),
          h('button', { type: 'button', onClick: () => setServerModal(false), className: 'text-slate-400 font-bold' }, '✕')
        ),
        h('p', { className: 'text-xs text-slate-600' }, 'Set your UniResearch BD backend URL (e.g., local Wi-Fi IP or live domain).'),
        h('form', { onSubmit: saveServerUrl, className: 'space-y-2.5' },
          h('input', {
            required: true,
            type: 'url',
            value: serverUrlInput,
            onChange: (e) => setServerUrlInput(e.target.value),
            placeholder: 'http://10.130.217.46:8000',
            className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs',
          }),
          h('button', { type: 'submit', className: 'w-full py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold' }, 'Save & Reconnect')
        )
      )
    );

    if (booting) {
      return h('div', { className: 'min-h-screen flex items-center justify-center bg-slate-50' },
        toastEl,
        motionStudioEl,
        h('div', { className: 'text-center space-y-2' },
          h('div', { className: 'w-14 h-14 rounded-2xl bg-emerald-900 flex items-center justify-center mx-auto shadow-lg' }, h(BrandEmblemSvg, { size: 38, dark: true, animate: true })),
          h('p', { className: 'text-sm text-slate-600 font-semibold' }, 'Loading your UniResearch BD account...')
        )
      );
    }

    // MANDATORY LOGIN / CREATE ACCOUNT GATE FOR FIRST-TIME & RETURNING USERS
    if (!user) {
      return h('div', { className: 'relative overflow-hidden min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex items-center justify-center p-4 sm:p-8' },
        h('div', { className: 'pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl ur-aurora' }),
        h('div', { className: 'pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-amber-500/15 blur-3xl ur-aurora', style: { animationDelay: '2s' } }),
        toastEl,
        motionStudioEl,
        apkPopupEl,
        serverModalEl,
        h('div', { className: 'relative z-10 max-w-5xl w-full grid lg:grid-cols-12 gap-8 items-center ur-animate-fade-up' },
          h('div', { className: 'lg:col-span-6 text-white space-y-5' },
            h('div', { className: 'flex items-center justify-between gap-3' },
              h('div', { className: 'flex items-center gap-3' },
                h('div', { className: 'w-12 h-12 rounded-2xl bg-emerald-950/90 border border-emerald-400/30 flex items-center justify-center shadow-lg' }, h(BrandEmblemSvg, { size: 34, dark: true, animate: true })),
                h('div', null,
                  h('div', { className: 'text-xl font-extrabold' }, 'UniResearch ', h('span', { className: 'text-amber-400' }, 'BD')),
                  h('div', { className: 'text-xs text-emerald-200' }, 'Bangladesh University Research Network')
                )
              ),
              h('button', {
                type: 'button',
                onClick: () => setMotionStudio((m) => ({ ...m, open: true, hideUi: false, key: m.key + 1 })),
                className: 'px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-amber-200 transition',
              }, '✨ Brand Intro')
            ),
            h('h1', { className: 'text-3xl sm:text-4xl font-extrabold leading-tight' }, 'Log In with Your University & Student ID to Enter.'),
            h('p', { className: 'text-sm sm:text-base text-emerald-100/90 leading-relaxed' }, 'First time here? Create your profile under your university (BUET, BAUET, DU, KUET, NSU, BRACU & 23+ more). Access all departments of your own university 100% free, and unlock other universities with student-friendly passes starting at ৳29/month.'),
            h('div', { className: 'grid sm:grid-cols-2 gap-3 text-xs' },
              [
                ['Your University = ৳0 Free', 'Log in with your University + Student ID to view all departments, ongoing projects & PDF reports of your own campus free.'],
                ['Student-Friendly Passes', 'Explore other universities from just ৳29/month per department or ৳149/month for all 29 universities.'],
                ['Upload Ongoing & Completed', 'Share your thesis, research paper, or project report PDF so juniors can discover ideas & avoid duplication.'],
                ['Secure Password Recovery', 'Change or reset your password anytime with a 6-digit email confirmation code.'],
              ].map(([title, desc], idx) =>
                h('div', { key: idx, className: 'bg-white/10 border border-white/15 rounded-xl p-3.5 space-y-1' },
                  h('div', { className: 'font-bold text-white' }, title),
                  h('div', { className: 'text-emerald-100/80' }, desc)
                )
              )
            )
          ),

          h('div', { className: 'lg:col-span-6 bg-white rounded-3xl shadow-2xl p-6 sm:p-8 space-y-4' },
            h('div', { className: 'flex items-center justify-between gap-2' },
              h('h2', { className: 'text-xl font-extrabold text-slate-900' },
                authMode === 'login' ? 'Student Sign In'
                  : authMode === 'register' ? 'Create University Profile'
                    : authMode === 'forgot' ? 'Forgot Password'
                      : 'Enter 6-Digit Email Code'
              ),
              (authMode === 'login' || authMode === 'register') && h('div', { className: 'flex bg-slate-100 p-1 rounded-xl text-xs font-bold' },
                h('button', { type: 'button', onClick: () => setAuthMode('login'), className: `px-3 py-1 rounded-lg ${authMode === 'login' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'Login'),
                h('button', { type: 'button', onClick: () => setAuthMode('register'), className: `px-3 py-1 rounded-lg ${authMode === 'register' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'Create Account')
              )
            ),

            authMode === 'login' && h('div', { className: 'grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold' },
              h('button', { type: 'button', onClick: () => setLoginMethod('student_id'), className: `py-1.5 rounded-lg ${loginMethod === 'student_id' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'University + Student ID'),
              h('button', { type: 'button', onClick: () => setLoginMethod('email'), className: `py-1.5 rounded-lg ${loginMethod === 'email' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'Email Login')
            ),

            h('form', { onSubmit: handleAuthSubmit, className: 'space-y-3' },
              authMode === 'register' && h('input', { required: true, value: authForm.name, onChange: (e) => setAuthForm({ ...authForm, name: e.target.value }), placeholder: 'Full Name *', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm' }),

              ((authMode === 'login' && loginMethod === 'student_id') || authMode === 'register') && h('select', {
                required: true,
                value: authForm.university_id,
                onChange: (e) => setAuthForm({ ...authForm, university_id: e.target.value }),
                className: 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white',
              },
                h('option', { value: '' }, 'Select Your University (e.g. BAUET, DU, BUET) *'),
                authOptions.universities.map((u) => h('option', { key: u.id, value: u.id }, `${u.short_name} — ${u.name}`))
              ),

              authMode === 'register' && h('div', { className: 'grid grid-cols-2 gap-2.5' },
                h('select', { required: true, value: authForm.department_id, onChange: (e) => setAuthForm({ ...authForm, department_id: e.target.value }), className: 'rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                  h('option', { value: '' }, 'Select Department *'),
                  authOptions.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
                ),
                h('input', { value: authForm.batch, onChange: (e) => setAuthForm({ ...authForm, batch: e.target.value }), placeholder: 'Batch (e.g. 2021)', className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs' })
              ),

              ((authMode === 'login' && loginMethod === 'student_id') || authMode === 'register') && h('input', {
                required: true,
                value: authForm.student_id_number,
                onChange: (e) => setAuthForm({ ...authForm, student_id_number: e.target.value }),
                placeholder: 'University Student ID (e.g. 2005041) *',
                className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm',
              }),

              ((authMode === 'login' && loginMethod === 'email') || authMode !== 'login') && h('input', {
                required: true,
                type: 'email',
                value: authForm.email,
                onChange: (e) => setAuthForm({ ...authForm, email: e.target.value }),
                placeholder: 'Email Address (for password recovery) *',
                className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm',
              }),

              authMode === 'reset' && h('input', {
                required: true,
                maxLength: 6,
                value: authForm.otp,
                onChange: (e) => setAuthForm({ ...authForm, otp: e.target.value.replace(/\D/g, '') }),
                placeholder: '6-Digit Email Confirmation Code *',
                className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-center font-mono text-lg tracking-widest',
              }),

              (authMode === 'login' || authMode === 'register' || authMode === 'reset') && h('input', {
                required: true,
                type: 'password',
                minLength: 6,
                value: authForm.password,
                onChange: (e) => setAuthForm({ ...authForm, password: e.target.value }),
                placeholder: authMode === 'reset' ? 'New Password (min 6 chars) *' : 'Password *',
                className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm',
              }),

              h('button', { type: 'submit', disabled: authLoading, className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm disabled:opacity-50' },
                authLoading ? 'Please wait...'
                  : authMode === 'login' ? 'Sign In & Enter Website'
                    : authMode === 'register' ? 'Create Account & Enter'
                      : authMode === 'forgot' ? 'Send 6-Digit Confirmation Code'
                        : 'Confirm & Update Password'
              )
            ),

            h('div', { className: 'flex justify-between text-xs text-slate-500' },
              authMode === 'login'
                ? h('button', { type: 'button', onClick: () => setAuthMode('forgot'), className: 'hover:underline' }, 'Forgot password?')
                : h('button', { type: 'button', onClick: () => setAuthMode('login'), className: 'text-emerald-700 font-bold hover:underline' }, '← Back to Sign In'),
              authMode === 'login' && h('button', { type: 'button', onClick: () => setAuthMode('register'), className: 'text-emerald-700 font-bold hover:underline' }, 'First time? Create Profile')
            ),

            IS_NATIVE_APP && h('div', { className: 'flex flex-wrap gap-2 pt-1' },
              h('button', {
                type: 'button',
                onClick: handleBiometricLogin,
                className: 'flex-1 py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold',
              }, 'Fingerprint Login'),
              h('button', {
                type: 'button',
                onClick: () => setServerModal(true),
                className: 'py-2 px-3 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50',
              }, 'Server URL')
            ),

            h('div', { className: 'border-t border-slate-100 pt-3 space-y-2' },
              h('div', { className: 'text-[11px] font-semibold text-slate-500' }, 'Quick Demo Login (Try Own-Uni Free vs Other-Uni Pass):'),
              h('div', { className: 'flex flex-wrap gap-1.5' },
                h('button', { type: 'button', onClick: () => handleDemoLogin('student'), className: 'px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold' }, 'BUET Student (ID 2005041)'),
                h('button', { type: 'button', onClick: () => handleDemoLogin('supervisor'), className: 'px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold' }, 'Supervisor'),
                h('button', { type: 'button', onClick: () => handleDemoLogin('moderator'), className: 'px-2.5 py-1 rounded-lg bg-indigo-700 text-white text-xs font-semibold' }, 'Moderator')
              )
            )
          )
        )
      );
    }

    return h('div', { className: 'min-h-screen flex flex-col bg-slate-50 text-slate-900' },
      toastEl,
      motionStudioEl,
      apkPopupEl,
      serverModalEl,

      // Website Navbar
      h('header', { className: 'bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-30' },
        h('div', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3' },
          h('a', { href: '/', onClick: (e) => { e.preventDefault(); navigateTo('home'); }, className: 'flex items-center gap-2.5 shrink-0 group' },
            h('div', { className: 'w-10 h-10 rounded-xl bg-emerald-900 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105' }, h(BrandEmblemSvg, { size: 30, dark: true, animate: false })),
            h('div', null,
              h('div', { className: 'font-extrabold text-slate-900 leading-none text-base' }, 'UniResearch ', h('span', { className: 'text-emerald-700' }, 'BD')),
              h('div', { className: 'text-[10px] text-slate-500 mt-0.5' }, 'Bangladesh University Research Network')
            )
          ),

          h('nav', { className: 'hidden xl:flex items-center gap-1' },
            navLinks.map(([key, label]) =>
              h('a', {
                key,
                href: PAGE_PATHS[key] || '/',
                onClick: (e) => { e.preventDefault(); navigateTo(key); },
                className: `px-3 py-2 rounded-lg text-xs font-bold transition ${(page === key || (key === 'universities' && page === 'university_portal')) ? 'bg-emerald-50 text-emerald-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`,
              }, label)
            )
          ),

          h('div', { className: 'flex items-center gap-2' },
            h('button', {
              type: 'button',
              title: 'Play UniResearch BD Brand Motion Studio',
              onClick: () => setMotionStudio((m) => ({ ...m, open: true, hideUi: false, key: m.key + 1 })),
              className: 'hidden md:inline-flex px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 transition',
            }, '✨ Intro'),
            user
              ? h('div', { className: 'flex items-center gap-2' },
                  user.university?.slug && h('button', {
                    onClick: () => navigateTo('university_portal', { slug: user.university.slug }),
                    className: 'hidden md:inline-flex px-2.5 py-1.5 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold hover:bg-sky-100',
                  }, `My Uni (${user.university.short_name})`),
                  h('button', {
                    onClick: () => navigateTo('workspace', { workspaceTab: 'submit' }),
                    className: `px-3 py-1.5 rounded-lg text-xs font-bold border transition ${page === 'workspace' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'}`,
                  }, `Workspace`),
                  h('button', {
                    onClick: () => navigateTo('profile'),
                    className: `px-3 py-1.5 rounded-lg text-xs font-bold border transition ${page === 'profile' ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'}`,
                  }, 'Edit Profile'),
                  h('div', { className: 'hidden sm:block text-right leading-tight cursor-pointer', onClick: () => navigateTo('profile') },
                    h('div', { className: 'text-xs font-bold text-slate-900' }, user.name),
                    h('div', { className: 'text-[10px] font-semibold text-emerald-700' }, user.student_id_number ? `ID: ${user.student_id_number}` : user.role.toUpperCase())
                  ),
                  h('button', { onClick: handleLogout, className: 'px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50' }, 'Logout')
                )
              : h('div', { className: 'flex items-center gap-2' },
                  h('button', { onClick: () => { setAuthMode('login'); setAuthModal(true); }, className: 'px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50' }, 'Student Login'),
                  h('button', { onClick: () => { setAuthMode('register'); setAuthModal(true); }, className: 'px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 shadow-sm' }, 'Create Profile')
                ),
            h('button', { onClick: () => setMobileMenu(!mobileMenu), className: 'xl:hidden p-2 rounded-lg border border-slate-200 text-slate-700' }, mobileMenu ? '✕' : '☰')
          )
        ),

        mobileMenu && h('div', { className: 'xl:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1' },
          navLinks.map(([key, label]) =>
            h('button', { key, onClick: () => navigateTo(key), className: `block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold ${page === key ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700'}` }, label)
          ),
          h('button', { onClick: () => navigateTo('profile'), className: 'block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-emerald-700' }, 'Edit Profile & Change Password'),
          h('button', { onClick: () => navigateTo('similarity'), className: 'block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700' }, 'Similarity Check'),
          h('button', { onClick: () => navigateTo('about'), className: 'block w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700' }, 'About & Contact')
        )
      ),

      // ==================== HOME PAGE ====================
      page === 'home' && h('div', { className: 'flex-1' },
        h('section', { className: 'bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white' },
          h('div', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 grid lg:grid-cols-12 gap-10 items-center' },
            h('div', { className: 'lg:col-span-7 space-y-5' },
              h('span', { className: 'inline-flex items-center gap-2 text-xs font-semibold uppercase bg-white/10 border border-white/20 px-3.5 py-1.5 rounded-full text-emerald-100' },
                'All Major Universities of Bangladesh · Department-Wise Portals'
              ),
              h('h1', { className: 'text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight' },
                'Your University Research Portal—Connected Across Bangladesh.'
              ),
              h('p', { className: 'text-base text-emerald-100/90 max-w-2xl leading-relaxed' },
                'Create your student profile under your university, log in with your Student ID, upload ongoing & completed project reports, research papers, and theses—free for your own university, with affordable department passes to explore other universities.'
              ),
              h('form', {
                onSubmit: (e) => { e.preventDefault(); setFilters((f) => ({ ...f, q: heroSearch })); navigateTo('archive'); },
                className: 'bg-white rounded-2xl p-2 shadow-xl flex flex-col sm:flex-row gap-2 max-w-2xl',
              },
                h('input', {
                  type: 'search',
                  value: heroSearch,
                  onChange: (e) => setHeroSearch(e.target.value),
                  placeholder: 'Search theses, ongoing projects, universities, or departments...',
                  className: 'flex-1 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none rounded-xl',
                }),
                h('button', { type: 'submit', className: 'px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shrink-0' }, 'Search Archive')
              ),
              h('div', { className: 'flex flex-wrap gap-2.5 pt-1 text-xs' },
                h('button', { onClick: () => navigateTo('universities'), className: 'px-4 py-2 rounded-xl bg-white text-emerald-950 font-bold hover:bg-emerald-50' }, `Browse ${taxonomy.universities.length || 29} University Portals`),
                h('button', { onClick: () => navigateTo('pricing'), className: 'px-4 py-2 rounded-xl bg-white/15 hover:bg-white/20 border border-white/25 font-semibold' }, 'Department Subscription Plans'),
                h('button', { onClick: () => navigateTo('similarity'), className: 'px-4 py-2 rounded-xl bg-white/15 hover:bg-white/20 border border-white/25 font-semibold' }, 'Check Topic Duplication')
              )
            ),
            h('div', { className: 'lg:col-span-5 grid grid-cols-2 gap-4' },
              [
                [stats.universities ?? 28, 'BD Universities', 'Dedicated portal per campus'],
                [taxonomy.departments.length || 10, 'Academic Departments', 'CSE, EEE, ME, CE, SWE & more'],
                [stats.works ?? 0, 'Theses & Projects', 'Ongoing + completed reports'],
                ['৳29/mo', 'Cross-Uni Dept Pass', 'Own university always FREE'],
              ].map(([val, title, sub], idx) =>
                h('div', { key: idx, className: 'bg-white/10 backdrop-blur rounded-2xl p-5 border border-white/15 space-y-1' },
                  h('div', { className: 'text-3xl font-extrabold text-white' }, val),
                  h('div', { className: 'text-sm font-bold text-emerald-100' }, title),
                  h('div', { className: 'text-xs text-emerald-200/80' }, sub)
                )
              )
            )
          )
        ),

        // Quick University Portal Directory Preview
        h('section', { className: 'bg-white border-b border-slate-200 py-10' },
          h('div', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5' },
            h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
              h('div', null,
                h('h2', { className: 'text-xl font-extrabold text-slate-900' }, 'University Research Portals Across Bangladesh'),
                h('p', { className: 'text-xs text-slate-500' }, 'Click any university to enter its department-wise portal (CSE, EEE, ME, CE, SWE, BBA & more).')
              ),
              h('button', { onClick: () => navigateTo('universities'), className: 'text-xs font-bold text-emerald-700 hover:underline' }, `View All ${taxonomy.universities.length} Universities →`)
            ),
            h('div', { className: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5' },
              taxonomy.universities.slice(0, 14).map((u) =>
                h('button', {
                  key: u.id,
                  onClick: () => navigateTo('university_portal', { slug: u.slug }),
                  className: 'p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-left transition space-y-1',
                },
                  h('div', { className: 'font-extrabold text-sm text-emerald-800' }, u.short_name),
                  h('div', { className: 'text-[11px] text-slate-600 line-clamp-2 leading-snug' }, u.name)
                )
              )
            )
          )
        ),

        // Featured Ongoing & Completed Works
        h('section', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6' },
          h('div', { className: 'flex flex-wrap items-end justify-between gap-4' },
            h('div', null,
              h('h2', { className: 'text-2xl font-extrabold text-slate-900' }, 'Recent Ongoing & Completed Research'),
              h('p', { className: 'text-sm text-slate-500 mt-1' }, 'See what students are actively working on and what has already been completed to avoid duplication.')
            ),
            h('button', { onClick: () => navigateTo('archive'), className: 'px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800' }, 'Explore Full Archive')
          ),
          h('div', { className: 'grid md:grid-cols-2 gap-5' }, works.slice(0, 4).map(renderWorkCard))
        ),

        // Commercial Freemium Model Highlight
        h('section', { className: 'bg-white border-y border-slate-200 py-12' },
          h('div', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8' },
            h('div', { className: 'text-center max-w-2xl mx-auto space-y-2' },
              h('h2', { className: 'text-2xl font-extrabold text-slate-900' }, 'Free for Your University · Affordable Passes for Cross-University Discovery'),
              h('p', { className: 'text-sm text-slate-500' }, 'Log in with your University Name, Student ID & Password for instant free access to your campus, and unlock other universities department-by-department.')
            ),
            h('div', { className: 'grid md:grid-cols-3 gap-6' },
              [
                ['Your Own University', '৳0 / Forever', 'Full free access to all departments, ongoing projects, completed theses & PDF reports of your own university.', 'emerald', () => { setAuthMode('register'); setAuthModal(true); }, 'Create Student Profile'],
                ['Single Department Pass', '৳29 / Month', 'Student-friendly pass: unlock 1 department (e.g. DU CSE or BAUET CSE) of another university—includes full PDF downloads.', 'sky', () => openCheckout({ plan_type: 'single_department', billing_cycle: 'monthly' }), 'Unlock a Department'],
                ['All-Bangladesh Pro', '৳149 / Month', 'Unlock every university & every department across Bangladesh + Similarity Check + AI Research Advisor.', 'indigo', () => openCheckout({ plan_type: 'all_access', billing_cycle: 'monthly' }), 'Go All-Access Pro'],
              ].map(([title, price, desc, tone, action, cta], idx) =>
                h('div', { key: idx, className: 'rounded-2xl border border-slate-200 p-6 bg-slate-50 flex flex-col justify-between gap-5' },
                  h('div', { className: 'space-y-2' },
                    h(Badge, { tone }, title),
                    h('div', { className: 'text-3xl font-extrabold text-slate-900' }, price),
                    h('p', { className: 'text-xs text-slate-600 leading-relaxed' }, desc)
                  ),
                  h('button', { onClick: action, className: 'w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold' }, cta)
                )
              )
            )
          )
        )
      ),

      // ==================== PAGE: ALL UNIVERSITIES DIRECTORY ====================
      page === 'universities' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6' },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-4' },
          h('div', null,
            h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, `Universities of Bangladesh (${filteredUniversities.length})`),
            h('p', { className: 'text-sm text-slate-500' }, 'Select any university to open its dedicated department-wise research portal.')
          ),
          h('div', { className: 'flex flex-wrap gap-2' },
            h('input', { type: 'search', value: uniSearch, onChange: (e) => setUniSearch(e.target.value), placeholder: 'Search BUET, DU, NSU, SUST...', className: 'rounded-xl border border-slate-300 px-3.5 py-2 text-xs bg-white' }),
            h('select', { value: uniTypeFilter, onChange: (e) => setUniTypeFilter(e.target.value), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white' },
              h('option', { value: '' }, 'All Types'),
              h('option', { value: 'public' }, 'Public Universities'),
              h('option', { value: 'private' }, 'Private Universities'),
              h('option', { value: 'international' }, 'International Universities')
            )
          )
        ),
        h('div', { className: 'grid sm:grid-cols-2 lg:grid-cols-3 gap-4' },
          filteredUniversities.map((u) => {
            const isOwn = user && Number(user.university_id) === Number(u.id);
            return h('div', {
              key: u.id,
              onClick: () => navigateTo('university_portal', { slug: u.slug }),
              className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-emerald-400 transition cursor-pointer flex flex-col justify-between gap-3',
            },
              h('div', { className: 'space-y-2' },
                h('div', { className: 'flex items-center justify-between gap-2' },
                  h('span', { className: 'text-lg font-extrabold text-emerald-800' }, u.short_name),
                  h('div', { className: 'flex gap-1.5' },
                    h(Badge, { tone: u.type === 'public' ? 'sky' : (u.type === 'private' ? 'indigo' : 'amber') }, u.type),
                    isOwn && h(Badge, { tone: 'emerald' }, 'Your Uni (Free)')
                  )
                ),
                h('div', { className: 'font-bold text-sm text-slate-900' }, u.name)
              ),
              h('div', { className: 'text-xs font-semibold text-emerald-700 pt-2 border-t border-slate-100' }, 'Open Department Portal →')
            );
          })
        )
      ),

      // ==================== PAGE: DEDICATED UNIVERSITY PORTAL ====================
      page === 'university_portal' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6' },
        !portalData
          ? h('div', { className: 'text-center py-12 text-slate-500 text-sm' }, 'Loading university portal...')
          : h('div', { className: 'space-y-6' },
              h('div', { className: 'bg-gradient-to-r from-emerald-900 to-teal-900 text-white rounded-3xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4' },
                h('div', { className: 'space-y-2' },
                  h('div', { className: 'flex flex-wrap items-center gap-2' },
                    h(Badge, { tone: 'emerald' }, portalData.university.short_name),
                    h(Badge, { tone: 'sky' }, portalData.university.type.toUpperCase()),
                    portalData.is_own_university
                      ? h(Badge, { tone: 'emerald' }, '✓ Your Own University — 100% Free Access')
                      : h(Badge, { tone: 'amber' }, 'Cross-University Portal')
                  ),
                  h('h1', { className: 'text-2xl sm:text-3xl font-extrabold' }, portalData.university.name),
                  h('p', { className: 'text-xs sm:text-sm text-emerald-100' },
                    portalData.is_own_university
                      ? 'You have full free access to every department, ongoing project, thesis, and PDF report here.'
                      : 'Browse free titles & previews below, or unlock any department starting at ৳29/month to read full reports & download PDFs.'
                  )
                ),
                !portalData.is_own_university && h('button', {
                  onClick: () => openCheckout({ plan_type: 'university_all', university_id: portalData.university.id }),
                  className: 'px-4 py-2.5 rounded-xl bg-white text-emerald-950 text-xs font-extrabold hover:bg-emerald-50 shrink-0',
                }, `Unlock All ${portalData.university.short_name} Depts (৳79/mo)`)
              ),

              // Department Cards Grid
              h('div', { className: 'space-y-3' },
                h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
                  h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Departments'),
                  h('div', { className: 'flex gap-2 text-xs' },
                    [['', 'All Stages'], ['ongoing', 'Ongoing Work'], ['completed', 'Completed']].map(([st, lbl]) =>
                      h('button', {
                        key: st,
                        onClick: () => setPortalStage(st),
                        className: `px-3 py-1 rounded-lg font-semibold ${portalStage === st ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`,
                      }, lbl)
                    )
                  )
                ),
                h('div', { className: 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3' },
                  portalData.departments.map((d) => {
                    const active = String(portalDeptId) === String(d.id);
                    return h('div', {
                      key: d.id,
                      onClick: () => setPortalDeptId(active ? '' : String(d.id)),
                      className: `p-4 rounded-2xl border cursor-pointer transition space-y-2 ${active ? 'bg-emerald-50 border-emerald-500 shadow-sm' : 'bg-white border-slate-200 hover:border-emerald-300'}`,
                    },
                      h('div', { className: 'flex items-center justify-between gap-1' },
                        h('span', { className: 'font-extrabold text-sm text-slate-900' }, d.short_name),
                        d.has_access
                          ? h(Badge, { tone: 'emerald' }, 'Open')
                          : h(Badge, { tone: 'amber' }, '🔒 ৳29')
                      ),
                      h('div', { className: 'text-[11px] text-slate-600 line-clamp-2' }, d.name),
                      h('div', { className: 'text-[11px] font-semibold text-slate-500' }, `${d.works_count} works · ${d.ongoing_count} ongoing`),
                      !d.has_access && h('button', {
                        type: 'button',
                        onClick: (e) => {
                          e.stopPropagation();
                          openCheckout({ plan_type: 'single_department', university_id: portalData.university.id, department_id: d.id });
                        },
                        className: 'w-full mt-1 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold',
                      }, 'Unlock Dept (৳29)')
                    );
                  })
                )
              ),

              // Department Works List
              h('div', { className: 'space-y-3' },
                h('h2', { className: 'text-lg font-bold text-slate-900' },
                  `Research Works (${portalWorks.length})`
                ),
                portalWorks.length === 0
                  ? h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3' },
                      h('p', { className: 'text-sm text-slate-500' }, 'No published works in this department filter yet.'),
                      h('button', {
                        onClick: () => {
                          if (!requireVerifiedAuth('upload a report to this department')) return;
                          setContribForm((f) => ({ ...f, university_id: String(portalData.university.id), department_id: portalDeptId || f.department_id }));
                          navigateTo('workspace', { workspaceTab: 'submit' });
                        },
                        className: 'px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold',
                      }, '+ Be the First to Upload a Report Here')
                    )
                  : h('div', { className: 'grid md:grid-cols-2 gap-4' }, portalWorks.map(renderWorkCard))
              )
            )
      ),

      // ==================== PAGE: ARCHIVE ====================
      page === 'archive' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6' },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-4' },
          h('div', null,
            h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Thesis, Report & Project Archive'),
            h('p', { className: 'text-sm text-slate-500' }, 'Filter ongoing & completed works across Bangladeshi universities and departments.')
          ),
          h('button', {
            onClick: () => user ? navigateTo('workspace', { workspaceTab: 'submit' }) : requireVerifiedAuth('upload your report or thesis'),
            className: 'px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800',
          }, '+ Upload Report / Thesis')
        ),

        h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3' },
          h('div', { className: 'flex flex-col sm:flex-row gap-3' },
            h('input', { type: 'search', value: filters.q, onChange: (e) => setFilters({ ...filters, q: e.target.value }), placeholder: 'Search by title, abstract, author, supervisor...', className: 'flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm' }),
            h('select', { value: filters.work_stage, onChange: (e) => setFilters({ ...filters, work_stage: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white' },
              h('option', { value: '' }, 'All Stages'),
              h('option', { value: 'ongoing' }, 'Ongoing Work'),
              h('option', { value: 'completed' }, 'Completed')
            ),
            h('select', { value: filters.sort, onChange: (e) => setFilters({ ...filters, sort: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white' },
              h('option', { value: 'newest' }, 'Newest First'),
              h('option', { value: 'citations' }, 'Most Cited'),
              h('option', { value: 'views' }, 'Most Viewed'),
              h('option', { value: 'title' }, 'Title A–Z')
            ),
            h('button', { onClick: () => setFilters({ q: '', university_id: '', department_id: '', batch: '', work_type: '', work_stage: '', research_area_id: '', technology_id: '', sort: 'newest' }), className: 'px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-600' }, 'Reset')
          ),
          h('div', { className: 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5' },
            h('select', { value: filters.university_id, onChange: (e) => setFilters({ ...filters, university_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white' },
              h('option', { value: '' }, 'All Universities'),
              taxonomy.universities.map((u) => h('option', { key: u.id, value: u.id }, `${u.short_name} — ${u.name}`))
            ),
            h('select', { value: filters.department_id, onChange: (e) => setFilters({ ...filters, department_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white' },
              h('option', { value: '' }, 'All Departments'),
              taxonomy.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
            ),
            h('select', { value: filters.work_type, onChange: (e) => setFilters({ ...filters, work_type: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white' },
              h('option', { value: '' }, 'All Work Types'),
              h('option', { value: 'thesis' }, 'Thesis'),
              h('option', { value: 'fyp' }, 'Final Year Project'),
              h('option', { value: 'capstone' }, 'Capstone'),
              h('option', { value: 'project' }, 'Project Report')
            ),
            h('select', { value: filters.research_area_id, onChange: (e) => setFilters({ ...filters, research_area_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white' },
              h('option', { value: '' }, 'All Research Areas'),
              taxonomy.research_areas.map((a) => h('option', { key: a.id, value: a.id }, a.name))
            ),
            h('select', { value: filters.technology_id, onChange: (e) => setFilters({ ...filters, technology_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white' },
              h('option', { value: '' }, 'All Technologies'),
              taxonomy.technologies.map((t) => h('option', { key: t.id, value: t.id }, t.name))
            )
          )
        ),

        works.length === 0
          ? h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm' }, 'No published works match your filters.')
          : h('div', { className: 'grid md:grid-cols-2 gap-4' }, works.map(renderWorkCard))
      ),

      // ==================== PAGE: PRICING / COMMERCIAL PLANS ====================
      page === 'pricing' && h('main', { className: 'max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 flex-1 space-y-8' },
        h('div', { className: 'text-center max-w-2xl mx-auto space-y-2' },
          h(Badge, { tone: 'emerald' }, 'Commercial Access Plans (BDT)'),
          h('h1', { className: 'text-3xl font-extrabold text-slate-900' }, 'Cross-University Department Subscriptions'),
          h('p', { className: 'text-sm text-slate-600' }, 'Your own university portal is always 100% free. Subscribe to explore full reports, ongoing projects, and PDF downloads from other Bangladeshi university departments—payable via bKash, Nagad, Rocket, or Card.')
        ),
        h('div', { className: 'grid sm:grid-cols-2 lg:grid-cols-3 gap-5' },
          plans.map((p, idx) =>
            h('div', { key: idx, className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between gap-5' },
              h('div', { className: 'space-y-2.5' },
                h('div', { className: 'flex items-center justify-between' },
                  h(Badge, { tone: p.plan_type === 'all_access' ? 'indigo' : (p.plan_type === 'university_all' ? 'sky' : 'emerald') }, p.billing_cycle.toUpperCase()),
                  h('span', { className: 'text-xs text-slate-400' }, `${p.duration_days} days`)
                ),
                h('h2', { className: 'text-lg font-bold text-slate-900' }, p.name),
                h('div', { className: 'text-3xl font-extrabold text-emerald-700' }, `৳${p.price_bdt}`),
                h('p', { className: 'text-xs text-slate-600 leading-relaxed' }, p.description)
              ),
              h('button', {
                onClick: () => openCheckout({ plan_type: p.plan_type, billing_cycle: p.billing_cycle }),
                className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold',
              }, 'Subscribe Now')
            )
          )
        )
      ),

      // ==================== PAGE: IDEA BANK ====================
      page === 'ideas' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-5' },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-4' },
          h('div', null,
            h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Research Idea Bank'),
            h('p', { className: 'text-sm text-slate-500' }, 'Discover original undergraduate and postgraduate thesis topics by domain and difficulty.')
          ),
          h('button', {
            onClick: () => { if (!requireVerifiedAuth('propose a research idea')) return; setContribType('idea'); navigateTo('workspace', { workspaceTab: 'submit' }); },
            className: 'px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800',
          }, '+ Propose Idea')
        ),
        h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid sm:grid-cols-4 gap-3' },
          h('input', { type: 'search', value: ideaFilter.q, onChange: (e) => setIdeaFilter({ ...ideaFilter, q: e.target.value }), placeholder: 'Search ideas...', className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs' }),
          h('select', { value: ideaFilter.research_area_id, onChange: (e) => setIdeaFilter({ ...ideaFilter, research_area_id: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white' },
            h('option', { value: '' }, 'All Domains'),
            taxonomy.research_areas.map((a) => h('option', { key: a.id, value: a.id }, a.name))
          ),
          h('select', { value: ideaFilter.difficulty_level, onChange: (e) => setIdeaFilter({ ...ideaFilter, difficulty_level: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white' },
            h('option', { value: '' }, 'All Difficulties'),
            h('option', { value: 'beginner' }, 'Beginner'),
            h('option', { value: 'intermediate' }, 'Intermediate'),
            h('option', { value: 'advanced' }, 'Advanced')
          ),
          h('select', { value: ideaFilter.target_degree, onChange: (e) => setIdeaFilter({ ...ideaFilter, target_degree: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white' },
            h('option', { value: '' }, 'All Degrees'),
            h('option', { value: 'undergraduate' }, 'Undergraduate'),
            h('option', { value: 'postgraduate' }, 'Postgraduate')
          )
        ),
        h('div', { className: 'grid md:grid-cols-2 lg:grid-cols-3 gap-4' },
          filteredIdeas.map((idea) =>
            h('div', { key: idea.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4' },
              h('div', { className: 'space-y-2.5' },
                h('div', { className: 'flex flex-wrap gap-1.5' },
                  h(Badge, { tone: idea.difficulty_level === 'advanced' ? 'rose' : 'amber' }, idea.difficulty_level),
                  h(Badge, { tone: 'sky' }, idea.target_degree),
                  h(Badge, { tone: idea.claim_status === 'open' ? 'emerald' : 'slate' }, idea.claim_status)
                ),
                h('h3', { className: 'font-bold text-slate-900' }, idea.title),
                idea.research_area && h('div', { className: 'text-xs font-semibold text-indigo-700' }, idea.research_area.name),
                h('p', { className: 'text-sm text-slate-600' }, idea.problem_statement)
              ),
              h('div', { className: 'flex items-center justify-between border-t border-slate-100 pt-3 gap-2' },
                h('button', { onClick: () => handleUpvoteIdea(idea.id), className: 'px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700' }, `▲ ${idea.upvotes_count}`),
                h('button', { onClick: () => handleClaimIdea(idea), className: 'px-2.5 py-1 rounded-lg bg-sky-50 text-xs font-semibold text-sky-700' }, idea.claim_status === 'open' ? 'Claim' : 'Update'),
                h('button', { onClick: () => saveToCollection('idea', idea.id), className: 'px-2.5 py-1 rounded-lg bg-emerald-50 text-xs font-semibold text-emerald-700' }, '+ Save')
              )
            )
          )
        )
      ),

      // ==================== PAGE: BOOKS & PAPERS ====================
      page === 'library' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-8' },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-4' },
          h('div', null,
            h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Digital Book Library & Research Papers'),
            h('p', { className: 'text-sm text-slate-500' }, 'Peer-reviewed publications and open-access academic textbooks.')
          ),
          h('div', { className: 'flex gap-2' },
            h('input', { type: 'search', value: libraryFilter.q, onChange: (e) => setLibraryFilter({ ...libraryFilter, q: e.target.value }), placeholder: 'Filter books & papers...', className: 'rounded-xl border border-slate-300 px-3.5 py-2 text-xs bg-white' }),
            h('select', { value: libraryFilter.license_type, onChange: (e) => setLibraryFilter({ ...libraryFilter, license_type: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white' },
              h('option', { value: '' }, 'All Licenses'),
              h('option', { value: 'open_access' }, 'Open Access'),
              h('option', { value: 'creative_commons' }, 'Creative Commons'),
              h('option', { value: 'external_reference' }, 'External Reference')
            )
          )
        ),
        h('section', { className: 'space-y-3' },
          h('h2', { className: 'text-xl font-bold text-slate-900' }, 'Research Paper Collection'),
          h('div', { className: 'grid md:grid-cols-2 gap-4' },
            filteredPapers.map((p) =>
              h('div', { key: p.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5' },
                h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
                  h('div', { className: 'flex gap-1.5' }, h(Badge, { tone: 'sky' }, p.venue_name || 'Publication'), h(Badge, { tone: 'slate' }, p.publication_year)),
                  h('span', { className: 'text-xs text-slate-500' }, `${p.citation_count} citations`)
                ),
                h('h3', { className: 'font-bold text-slate-900' }, p.title),
                h('p', { className: 'text-sm text-slate-600' }, p.abstract),
                h('div', { className: 'flex items-center justify-between pt-2 border-t border-slate-100 text-xs' },
                  h('span', { className: 'text-slate-500' }, (p.authors_json || []).join(', ')),
                  h('div', { className: 'flex gap-2' },
                    p.paper_url && h('a', { href: p.paper_url, target: '_blank', rel: 'noreferrer', className: 'px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium' }, 'DOI / Link'),
                    h('button', { onClick: () => saveToCollection('paper', p.id), className: 'px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-medium' }, '+ Save')
                  )
                )
              )
            )
          )
        ),
        h('section', { className: 'space-y-3' },
          h('h2', { className: 'text-xl font-bold text-slate-900' }, 'Digital Book Library'),
          h('div', { className: 'grid md:grid-cols-3 gap-4' },
            filteredBooks.map((b) =>
              h('div', { key: b.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3' },
                h('div', { className: 'space-y-2' },
                  h(Badge, { tone: b.license_type === 'open_access' ? 'emerald' : 'amber' }, b.license_type.replace('_', ' ')),
                  h('h3', { className: 'font-bold text-slate-900' }, b.title),
                  h('div', { className: 'text-xs text-slate-500' }, `${b.authors} (${b.publication_year || ''})`),
                  h('p', { className: 'text-sm text-slate-600' }, b.description)
                ),
                h('div', { className: 'flex items-center justify-between pt-2 border-t border-slate-100 text-xs' },
                  b.resource_url ? h('a', { href: b.resource_url, target: '_blank', rel: 'noreferrer', className: 'px-3 py-1 rounded-lg bg-slate-900 text-white font-medium' }, 'Open Book') : h('span'),
                  h('button', { onClick: () => saveToCollection('book', b.id), className: 'px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-medium' }, '+ Save')
                )
              )
            )
          )
        )
      ),

      // ==================== PAGE: SIMILARITY CHECK ====================
      page === 'similarity' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1' },
        !user
          ? h('div', { className: 'bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-2xl mx-auto space-y-4 shadow-sm' },
              h(Badge, { tone: 'emerald' }, 'Student Tool'),
              h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Similar Research Detection'),
              h('p', { className: 'text-sm text-slate-600' }, 'Sign in with your University & Student ID to check if your proposed topic already exists across ongoing or completed Bangladeshi university works.'),
              h('div', { className: 'flex justify-center gap-3' },
                h('button', { onClick: () => { setAuthMode('login'); setAuthModal(true); }, className: 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold' }, 'Student Login'),
                h('button', { onClick: () => handleDemoLogin('student'), className: 'px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700' }, 'Try BUET Student Demo')
              )
            )
          : h('div', { className: 'grid lg:grid-cols-2 gap-6' },
              h('form', { onSubmit: runSimilarityCheck, className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                h('h1', { className: 'text-xl font-bold text-slate-900' }, 'Similar Research Detection'),
                h('input', { required: true, value: simForm.title, onChange: (e) => setSimForm({ ...simForm, title: e.target.value }), placeholder: 'Proposed Thesis / Project Title *', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' }),
                h('textarea', { rows: 4, value: simForm.abstract, onChange: (e) => setSimForm({ ...simForm, abstract: e.target.value }), placeholder: 'Abstract / Methodology summary...', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' }),
                h('button', { type: 'submit', disabled: simLoading, className: 'w-full py-2.5 rounded-xl bg-emerald-700 text-white font-semibold text-sm' }, simLoading ? 'Analyzing...' : 'Run Similarity Check')
              ),
              h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Detection Results'),
                !simResult
                  ? h('p', { className: 'text-sm text-slate-500' }, 'Submit a proposed topic to check overlap.')
                  : h('div', { className: 'space-y-3' },
                      h('div', { className: 'flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200' },
                        h('div', { className: 'font-bold uppercase text-slate-900' }, `Risk: ${simResult.risk_level}`),
                        h(Badge, { tone: simResult.risk_level === 'high' ? 'rose' : 'emerald' }, `Top Match: ${simResult.highest_similarity}%`)
                      ),
                      simResult.matches.map((m) =>
                        h('div', { key: `${m.resource_type}-${m.id}`, className: 'border border-slate-200 rounded-xl p-4 space-y-1.5' },
                          h('div', { className: 'flex justify-between text-xs' }, h(Badge, { tone: 'sky' }, `${m.work_type} · ${m.university || ''}`), h('strong', { className: 'text-emerald-700' }, `${m.similarity_percent}%`)),
                          h('div', { className: 'font-semibold text-sm' }, m.title),
                          m.reasons && h('div', { className: 'text-xs text-slate-500' }, m.reasons.join(' · '))
                        )
                      )
                    )
              )
            )
      ),

      // ==================== PAGE: AI RESEARCH ADVISOR ====================
      page === 'ai' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1' },
        !user
          ? h('div', { className: 'bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-2xl mx-auto space-y-4 shadow-sm' },
              h(Badge, { tone: 'emerald' }, 'AI Research Assistant'),
              h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Uni Research Bangladesh — AI Advisor'),
              h('p', { className: 'text-sm text-slate-600' }, 'Sign in with your University & Student ID to get topic uniqueness analysis, duplication warnings, and unique Bangladeshi research angles.'),
              h('div', { className: 'flex justify-center gap-3' },
                h('button', { onClick: () => { setAuthMode('login'); setAuthModal(true); }, className: 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold' }, 'Student Login'),
                h('button', { onClick: () => handleDemoLogin('student'), className: 'px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700' }, 'Try Student Demo')
              )
            )
          : h('div', { className: 'grid lg:grid-cols-3 gap-6' },
              h('div', { className: 'lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden', style: { minHeight: '540px' } },
                h('div', { className: 'px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50' },
                  h('h1', { className: 'text-base font-bold text-slate-900' }, 'Uni Research Bangladesh — AI Advisor'),
                  aiMeta.provider && h(Badge, { tone: aiMeta.llm_configured ? 'emerald' : 'amber' }, aiMeta.llm_configured ? aiMeta.provider.toUpperCase() : 'DB Fallback')
                ),
                h('div', { className: 'flex-1 p-5 space-y-3 overflow-y-auto max-h-[400px]' },
                  aiMessages.map((msg, idx) =>
                    h('div', { key: idx, className: `flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}` },
                      h('div', { className: `max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${msg.role === 'user' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-800 border border-slate-200'}` }, msg.content)
                    )
                  )
                ),
                h('form', { onSubmit: (e) => { e.preventDefault(); sendAiMessage(); }, className: 'p-4 border-t border-slate-200 bg-slate-50 flex gap-2' },
                  h('input', { value: aiInput, onChange: (e) => setAiInput(e.target.value), placeholder: 'Ask about your thesis topic (Bangla / Banglish / English)...', className: 'flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white' }),
                  h('button', { type: 'submit', disabled: aiLoading || !aiInput.trim(), className: 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold' }, aiLoading ? '...' : 'Ask')
                )
              ),
              h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3' },
                h('h3', { className: 'font-bold text-slate-900 text-sm' }, 'Matched Works Checked'),
                aiMeta.matches.length === 0
                  ? h('p', { className: 'text-xs text-slate-500' }, 'Send a message to see matched archive works.')
                  : aiMeta.matches.map((m) =>
                      h('div', { key: `${m.resource_type}-${m.id}`, className: 'border border-slate-200 rounded-xl p-3 text-xs space-y-1' },
                        h('div', { className: 'font-bold text-emerald-700' }, `${m.similarity_percent}% match · ${m.university || ''}`),
                        h('div', { className: 'font-semibold text-slate-900' }, m.title)
                      )
                    )
              )
            )
      ),

      // ==================== PAGE: EDIT PROFILE & CHANGE PASSWORD ====================
      page === 'profile' && h('main', { className: 'max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6' },
        h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
          h('div', null,
            h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, 'Edit Profile & Change Password'),
            h('p', { className: 'text-sm text-slate-500' }, 'Update your student profile information or change your password with 6-digit email verification.')
          ),
          user.university && h(Badge, { tone: 'emerald' }, `${user.university.short_name} · Student ID: ${user.student_id_number || 'N/A'}`)
        ),

        h('div', { className: 'grid lg:grid-cols-2 gap-6' },
          // Left: Edit Profile Form
          h('form', { onSubmit: handleUpdateProfile, className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
            h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Student Profile Information'),
            h('div', { className: 'grid grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs' },
              h('div', null, h('div', { className: 'text-slate-400' }, 'University (Locked)'), h('div', { className: 'font-bold text-slate-900' }, user.university?.short_name || 'N/A')),
              h('div', null, h('div', { className: 'text-slate-400' }, 'Student ID (Locked)'), h('div', { className: 'font-bold text-slate-900' }, user.student_id_number || 'N/A'))
            ),
            h('div', null,
              h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Full Name *'),
              h('input', { required: true, value: profileForm.name, onChange: (e) => setProfileForm({ ...profileForm, name: e.target.value }), className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' })
            ),
            h('div', null,
              h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Email Address (for password change codes) *'),
              h('input', { required: true, type: 'email', value: profileForm.email, onChange: (e) => setProfileForm({ ...profileForm, email: e.target.value }), className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' })
            ),
            h('div', { className: 'grid grid-cols-2 gap-2.5' },
              h('div', null,
                h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Department'),
                h('select', { value: profileForm.department_id, onChange: (e) => setProfileForm({ ...profileForm, department_id: e.target.value }), className: 'w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                  h('option', { value: '' }, 'Select Department'),
                  taxonomy.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
                )
              ),
              h('div', null,
                h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Batch'),
                h('input', { value: profileForm.batch, onChange: (e) => setProfileForm({ ...profileForm, batch: e.target.value }), placeholder: 'e.g. 2021', className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs' })
              )
            ),
            h('div', null,
              h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Bio / Research Interests'),
              h('textarea', { rows: 3, value: profileForm.bio, onChange: (e) => setProfileForm({ ...profileForm, bio: e.target.value }), placeholder: 'Write a short academic bio...', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' })
            ),
            h('div', null,
              h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'Google Scholar / ORCID URL (Optional)'),
              h('input', { type: 'url', value: profileForm.orcid_or_scholar_url, onChange: (e) => setProfileForm({ ...profileForm, orcid_or_scholar_url: e.target.value }), placeholder: 'https://scholar.google.com/...', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' })
            ),
            h('button', { type: 'submit', disabled: profileForm.saving, className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold disabled:opacity-50' }, profileForm.saving ? 'Saving...' : 'Save Profile Changes')
          ),

          // Right: Change Password with 6-Digit Email Confirmation Code
          h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit' },
            h('div', null,
              h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Change Password (6-Digit Email Code)'),
              h('p', { className: 'text-xs text-slate-500 mt-1' }, `Step 1: Send a 6-digit confirmation code to ${user.email}. Step 2: Enter the code and your new password.`)
            ),
            h('button', {
              type: 'button',
              disabled: pwdForm.loading,
              onClick: handleRequestPasswordChangeCode,
              className: 'w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50',
            }, pwdForm.loading ? 'Sending Code...' : (pwdForm.codeSent ? 'Resend 6-Digit Confirmation Code' : 'Send 6-Digit Confirmation Code to Email')),
            h('form', { onSubmit: handleConfirmPasswordChange, className: 'space-y-3 pt-3 border-t border-slate-100' },
              h('div', null,
                h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, '6-Digit Confirmation Code *'),
                h('input', {
                  required: true,
                  maxLength: 6,
                  value: pwdForm.code,
                  onChange: (e) => setPwdForm({ ...pwdForm, code: e.target.value.replace(/\D/g, '') }),
                  placeholder: 'Enter 6-digit code',
                  className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-center font-mono text-lg tracking-widest',
                })
              ),
              h('div', null,
                h('label', { className: 'block text-xs font-semibold text-slate-700 mb-1' }, 'New Password (min 6 characters) *'),
                h('input', {
                  required: true,
                  type: 'password',
                  minLength: 6,
                  value: pwdForm.password,
                  onChange: (e) => setPwdForm({ ...pwdForm, password: e.target.value }),
                  placeholder: 'Enter new password',
                  className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
                })
              ),
              h('button', {
                type: 'submit',
                disabled: pwdForm.loading,
                className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold disabled:opacity-50',
              }, pwdForm.loading ? 'Updating Password...' : 'Confirm Code & Change Password')
            )
          )
        ),

        // Native Android App Features Card (Fingerprint, Push Notifications, Camera)
        IS_NATIVE_APP && h('div', { className: 'bg-white rounded-2xl border border-emerald-200 p-6 shadow-sm space-y-4' },
          h('div', { className: 'flex flex-wrap items-center justify-between gap-2' },
            h('div', null,
              h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Android App Native Features'),
              h('p', { className: 'text-xs text-slate-500' }, `Connected Server: ${getServerOrigin()}`)
            ),
            h('button', { type: 'button', onClick: () => setServerModal(true), className: 'px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700' }, 'Change Server URL')
          ),
          h('div', { className: 'grid sm:grid-cols-3 gap-3' },
            h('div', { className: 'border border-slate-200 rounded-xl p-4 space-y-2' },
              h('div', { className: 'text-sm font-bold text-slate-900' }, 'Fingerprint Login'),
              h('p', { className: 'text-xs text-slate-500' }, bioEnabled ? 'Enabled for 1-tap biometric unlock on this phone.' : 'Use your phone fingerprint to sign in faster.'),
              h('button', {
                type: 'button',
                onClick: handleToggleBiometric,
                className: `w-full py-2 rounded-xl text-xs font-bold ${bioEnabled ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-700 text-white'}`,
              }, bioEnabled ? 'Disable Fingerprint' : 'Enable Fingerprint')
            ),
            h('div', { className: 'border border-slate-200 rounded-xl p-4 space-y-2' },
              h('div', { className: 'text-sm font-bold text-slate-900' }, 'Push Notifications'),
              h('p', { className: 'text-xs text-slate-500' }, `Status: ${pushStatus}`),
              h('button', {
                type: 'button',
                onClick: handleEnablePush,
                className: 'w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold',
              }, 'Enable & Test Alert')
            ),
            h('div', { className: 'border border-slate-200 rounded-xl p-4 space-y-2' },
              h('div', { className: 'text-sm font-bold text-slate-900' }, 'Camera Scan / Photo'),
              h('p', { className: 'text-xs text-slate-500' }, 'Capture Student ID card, thesis diagram, or lab hardware.'),
              h('button', {
                type: 'button',
                onClick: handleCaptureCamera,
                className: 'w-full py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold',
              }, 'Open Camera')
            )
          ),
          cameraPhoto && h('div', { className: 'pt-2' },
            h('div', { className: 'text-xs font-semibold text-slate-600 mb-1.5' }, 'Latest Captured Photo:'),
            h('img', { src: cameraPhoto, alt: 'Captured from Android Camera', className: 'max-h-56 rounded-xl border border-slate-200 shadow-sm' })
          )
        )
      ),

      // ==================== PAGE: ABOUT ====================
      page === 'about' && h('main', { className: 'max-w-5xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10 flex-1 space-y-6' },
        h('div', { className: 'bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-4' },
          h(Badge, { tone: 'emerald' }, 'About UniResearch BD'),
          h('h1', { className: 'text-3xl font-extrabold text-slate-900' }, 'Unifying Academic Research Across Every Bangladeshi University'),
          h('p', { className: 'text-sm text-slate-600 leading-relaxed' }, 'Students register under their university with their Student ID, upload ongoing & completed reports, theses, and research papers, access their own university 100% free, and use affordable department-wise subscriptions to explore other universities across Bangladesh.')
        )
      ),

      // ==================== PAGE: MEMBER WORKSPACE ====================
      page === 'workspace' && h('main', { className: 'max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex-1 space-y-6' },
        !user
          ? h('div', { className: 'bg-white rounded-3xl border border-slate-200 p-10 text-center max-w-xl mx-auto space-y-4' },
              h('h1', { className: 'text-2xl font-bold text-slate-900' }, 'Student & Researcher Workspace'),
              h('button', { onClick: () => { setAuthMode('login'); setAuthModal(true); }, className: 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold' }, 'Sign In with Student ID')
            )
          : h('div', { className: 'space-y-6' },
              h('div', { className: 'flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4' },
                h('div', null,
                  h('h1', { className: 'text-2xl font-extrabold text-slate-900' }, `${user.name} (${user.university?.short_name || user.role})`),
                  h('p', { className: 'text-xs text-slate-500' }, `Student ID: ${user.student_id_number || 'N/A'} · Dept: ${user.department?.short_name || 'N/A'} · ${user.email}`)
                ),
                h('div', { className: 'flex flex-wrap gap-2' },
                  [
                    ['submit', editingWorkId ? 'Edit Report' : 'Upload Report / Thesis'],
                    ['mine', `My Uploads (${myWorks.length})`],
                    ['subscriptions', `My Passes (${activeSubsCount})`],
                    ['collections', `Saved (${totalSavedCount})`],
                    ['password', 'Change Password'],
                    ...(['supervisor', 'moderator', 'admin'].includes(user.role)
                      ? [['moderation', `Moderation (${modQueue.length + pendingUsers.length})`]]
                      : []),
                  ].map(([k, label]) =>
                    h('button', {
                      key: k,
                      onClick: () => setWorkspaceTab(k),
                      className: `px-3.5 py-2 rounded-xl text-xs font-bold ${workspaceTab === k ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-200 text-slate-700'}`,
                    }, label)
                  )
                )
              ),

              // Upload / Submit Tab (with Ongoing/Completed + PDF File Upload!)
              workspaceTab === 'submit' && h('form', { onSubmit: handleContributeSubmit, className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 max-w-3xl' },
                h('div', { className: 'flex items-center justify-between' },
                  h('h2', { className: 'text-xl font-bold text-slate-900' }, editingWorkId ? 'Edit & Resubmit Work' : 'Upload Project Report / Thesis / Paper'),
                  !editingWorkId && h('select', { value: contribType, onChange: (e) => setContribType(e.target.value), className: 'rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold bg-white' },
                    h('option', { value: 'work' }, 'Thesis / Project Report / FYP'),
                    h('option', { value: 'paper' }, 'Research Paper'),
                    h('option', { value: 'idea' }, 'Research Idea'),
                    h('option', { value: 'book' }, 'Digital Book')
                  )
                ),
                h('input', { required: true, value: contribForm.title, onChange: (e) => setContribForm({ ...contribForm, title: e.target.value }), placeholder: 'Title *', className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm' }),

                contribType === 'work' && h('div', { className: 'grid sm:grid-cols-2 gap-2.5' },
                  h('select', { value: contribForm.work_type, onChange: (e) => setContribForm({ ...contribForm, work_type: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                    h('option', { value: 'thesis' }, 'Thesis Paper'),
                    h('option', { value: 'fyp' }, 'Final Year Project'),
                    h('option', { value: 'project' }, 'Project Report'),
                    h('option', { value: 'capstone' }, 'Capstone Project')
                  ),
                  h('select', { value: contribForm.work_stage, onChange: (e) => setContribForm({ ...contribForm, work_stage: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                    h('option', { value: 'ongoing' }, 'Ongoing (Currently Working On)'),
                    h('option', { value: 'completed' }, 'Completed')
                  ),
                  h('select', { required: true, value: contribForm.university_id, onChange: (e) => setContribForm({ ...contribForm, university_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                    h('option', { value: '' }, 'Select University *'),
                    taxonomy.universities.map((u) => h('option', { key: u.id, value: u.id }, `${u.short_name} — ${u.name}`))
                  ),
                  h('select', { required: true, value: contribForm.department_id, onChange: (e) => setContribForm({ ...contribForm, department_id: e.target.value }), className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                    h('option', { value: '' }, 'Select Department *'),
                    taxonomy.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
                  ),
                  h('input', { required: true, value: contribForm.authors_text, onChange: (e) => setContribForm({ ...contribForm, authors_text: e.target.value }), placeholder: 'Author Name(s) (comma-separated) *', className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),
                  h('input', { type: 'number', required: true, value: contribForm.completion_year, onChange: (e) => setContribForm({ ...contribForm, completion_year: e.target.value }), placeholder: 'Year *', className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),
                  h('input', { value: contribForm.supervisor_name, onChange: (e) => setContribForm({ ...contribForm, supervisor_name: e.target.value }), placeholder: 'Supervisor Name', className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),
                  h('input', { value: contribForm.repository_url, onChange: (e) => setContribForm({ ...contribForm, repository_url: e.target.value }), placeholder: 'GitHub / Code URL (Optional)', className: 'rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),
                  h('div', { className: 'sm:col-span-2 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-1' },
                    h('label', { className: 'block text-xs font-bold text-emerald-900' }, 'Upload Report / Thesis PDF or DOCX (Max 15MB)'),
                    h('input', {
                      type: 'file',
                      accept: '.pdf,.doc,.docx',
                      onChange: (e) => setDocumentFile(e.target.files?.[0] || null),
                      className: 'text-xs text-slate-700 w-full',
                    })
                  )
                ),

                contribType === 'idea' && h('select', { required: true, value: contribForm.research_area_id, onChange: (e) => setContribForm({ ...contribForm, research_area_id: e.target.value }), className: 'w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                  h('option', { value: '' }, 'Select Research Area *'),
                  taxonomy.research_areas.map((a) => h('option', { key: a.id, value: a.id }, a.name))
                ),

                contribType === 'paper' && h('input', { required: true, value: contribForm.authors_text, onChange: (e) => setContribForm({ ...contribForm, authors_text: e.target.value }), placeholder: 'Authors (comma-separated) *', className: 'w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),
                contribType === 'book' && h('input', { required: true, value: contribForm.authors, onChange: (e) => setContribForm({ ...contribForm, authors: e.target.value }), placeholder: 'Book Author(s) *', className: 'w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs' }),

                contribType === 'idea'
                  ? h('textarea', { required: true, rows: 3, value: contribForm.problem_statement, onChange: (e) => setContribForm({ ...contribForm, problem_statement: e.target.value }), placeholder: 'Problem statement (min 20 chars) *', className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm' })
                  : h('textarea', { required: true, rows: 3, value: contribForm.abstract, onChange: (e) => setContribForm({ ...contribForm, abstract: e.target.value }), placeholder: 'Abstract / Summary (min 30 chars) *', className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm' }),

                h('button', { type: 'submit', className: 'w-full py-2.5 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800' }, editingWorkId ? 'Update & Resubmit' : 'Upload & Submit for Verification')
              ),

              // My Subscriptions & Receipts Tab
              workspaceTab === 'subscriptions' && h('div', { className: 'grid lg:grid-cols-2 gap-6' },
                h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                  h('div', { className: 'flex items-center justify-between' },
                    h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Active Department Passes'),
                    h('button', { onClick: () => openCheckout(), className: 'px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold' }, '+ New Pass')
                  ),
                  subscriptions.length === 0
                    ? h('p', { className: 'text-sm text-slate-500' }, 'No cross-university subscriptions yet. Your own university is always free!')
                    : subscriptions.map((s) =>
                        h('div', { key: s.id, className: 'border border-slate-200 rounded-xl p-4 space-y-1.5' },
                          h('div', { className: 'flex items-center justify-between' },
                            h(Badge, { tone: 'emerald' }, s.plan_type.replace('_', ' ').toUpperCase()),
                            h('span', { className: 'font-bold text-sm text-emerald-700' }, `৳${s.price_bdt}`)
                          ),
                          h('div', { className: 'text-sm font-bold text-slate-900' },
                            s.plan_type === 'all_access'
                              ? 'All Bangladeshi Universities & Departments'
                              : `${s.university?.short_name || 'University'}${s.department ? ` — ${s.department.short_name}` : ' (All Departments)'}`
                          ),
                          h('div', { className: 'text-xs text-slate-500' }, `Expires: ${new Date(s.expires_at).toLocaleDateString()}`)
                        )
                      )
                ),
                h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                  h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Payment Receipts'),
                  transactions.length === 0
                    ? h('p', { className: 'text-sm text-slate-500' }, 'No payment transactions yet.')
                    : transactions.map((t) =>
                        h('div', { key: t.id, className: 'border border-slate-200 rounded-xl p-3.5 flex items-center justify-between text-xs' },
                          h('div', null,
                            h('div', { className: 'font-mono font-bold text-slate-900' }, t.transaction_ref),
                            h('div', { className: 'text-slate-500' }, `${t.payment_method.toUpperCase()} · ${t.payer_account}`)
                          ),
                          h('div', { className: 'text-right' },
                            h('div', { className: 'font-bold text-emerald-700' }, `৳${t.amount_bdt} BDT`),
                            h(Badge, { tone: 'emerald' }, t.status)
                          )
                        )
                      )
                )
              ),

              workspaceTab === 'mine' && h('div', { className: 'space-y-3' },
                myWorks.length === 0
                  ? h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-8 text-sm text-slate-500' }, 'No submissions yet.')
                  : myWorks.map((w) =>
                      h('div', { key: w.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2' },
                        h('div', { className: 'flex items-center justify-between' },
                          h('div', { className: 'flex gap-2' }, h(Badge, { tone: w.status === 'published' ? 'emerald' : 'amber' }, w.status), h(Badge, { tone: 'sky' }, w.work_stage || 'completed')),
                          w.status !== 'published' && h('button', { onClick: () => startEditWork(w), className: 'px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold' }, 'Edit & Resubmit')
                        ),
                        h('div', { className: 'font-bold text-slate-900' }, w.title),
                        h('p', { className: 'text-xs text-slate-600 line-clamp-2' }, w.abstract)
                      )
                    )
              ),

              workspaceTab === 'collections' && h('div', { className: 'space-y-4' },
                collections.map((col) =>
                  h('div', { key: col.id, className: 'bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3' },
                    h('div', { className: 'flex justify-between' }, h('h3', { className: 'font-bold text-slate-900' }, col.name), h(Badge, { tone: 'emerald' }, `${col.items.length} saved`)),
                    col.items.map((item) =>
                      h('div', { key: item.id, className: 'py-2 border-t border-slate-100 flex justify-between text-xs' },
                        h('span', { className: 'font-semibold' }, item.resource.title),
                        h('button', { onClick: () => removeCollectionItem(item.id), className: 'text-rose-600 font-semibold' }, 'Remove')
                      )
                    )
                  )
                )
              ),

              workspaceTab === 'password' && h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-lg space-y-4' },
                h('div', null,
                  h('h2', { className: 'text-lg font-bold text-slate-900' }, 'Change Password (6-Digit Email Verification)'),
                  h('p', { className: 'text-xs text-slate-500 mt-1' }, `For your security, a 6-digit confirmation code will be emailed to ${user.email} before changing your password.`)
                ),
                h('button', {
                  type: 'button',
                  disabled: pwdForm.loading,
                  onClick: handleRequestPasswordChangeCode,
                  className: 'px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50',
                }, pwdForm.loading ? 'Sending Code...' : (pwdForm.codeSent ? 'Resend 6-Digit Code' : 'Send 6-Digit Confirmation Code')),
                h('form', { onSubmit: handleConfirmPasswordChange, className: 'space-y-3 pt-2 border-t border-slate-100' },
                  h('input', {
                    required: true,
                    maxLength: 6,
                    value: pwdForm.code,
                    onChange: (e) => setPwdForm({ ...pwdForm, code: e.target.value.replace(/\D/g, '') }),
                    placeholder: 'Enter 6-Digit Email Code *',
                    className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-center font-mono text-lg tracking-widest',
                  }),
                  h('input', {
                    required: true,
                    type: 'password',
                    minLength: 6,
                    value: pwdForm.password,
                    onChange: (e) => setPwdForm({ ...pwdForm, password: e.target.value }),
                    placeholder: 'New Password (min 6 chars) *',
                    className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
                  }),
                  h('button', {
                    type: 'submit',
                    disabled: pwdForm.loading,
                    className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold disabled:opacity-50',
                  }, pwdForm.loading ? 'Updating...' : 'Confirm & Change Password')
                )
              ),

              workspaceTab === 'moderation' && h('div', { className: 'grid lg:grid-cols-2 gap-6' },
                h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                  h('h2', { className: 'text-lg font-bold text-slate-900' }, `Pending Submissions (${modQueue.length})`),
                  modQueue.map((item) =>
                    h('div', { key: `${item.resource_type}-${item.id}`, className: 'border border-slate-200 rounded-xl p-4 space-y-2' },
                      h('div', { className: 'font-bold text-sm' }, item.title),
                      h('div', { className: 'flex gap-2' },
                        h('button', { onClick: () => handleModerate(item.resource_type, item.id, 'approve'), className: 'px-3 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold' }, 'Approve'),
                        h('button', { onClick: () => handleModerate(item.resource_type, item.id, 'request_revision'), className: 'px-3 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-semibold' }, 'Revision'),
                        h('button', { onClick: () => handleModerate(item.resource_type, item.id, 'reject'), className: 'px-3 py-1 rounded-lg bg-rose-100 text-rose-700 text-xs font-semibold' }, 'Reject')
                      )
                    )
                  )
                ),
                h('div', { className: 'bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4' },
                  h('h2', { className: 'text-lg font-bold text-slate-900' }, `Academic ID Verification (${pendingUsers.length})`),
                  pendingUsers.map((u) =>
                    h('div', { key: u.id, className: 'border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3' },
                      h('div', { className: 'text-xs' }, h('div', { className: 'font-bold text-sm' }, u.name), h('div', null, `${u.university?.short_name || ''} · ID: ${u.student_id_number || 'N/A'}`)),
                      h('button', { onClick: () => handleVerifyAcademicUser(u.id), className: 'px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold' }, 'Verify')
                    )
                  )
                )
              )
            )
      ),

      // ==================== FOOTER ====================
      h('footer', { className: 'bg-slate-950 text-slate-300 mt-auto border-t border-slate-800' },
        h('div', { className: 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs' },
          h('div', { className: 'space-y-2' },
            h('div', { className: 'font-extrabold text-white text-base' }, 'UniResearch ', h('span', { className: 'text-emerald-400' }, 'BD')),
            h('p', { className: 'text-slate-400' }, 'Unified university research portals across Bangladesh—free for your campus, with department-wise cross-university passes.')
          ),
          h('div', { className: 'space-y-1.5' },
            h('div', { className: 'font-bold text-white uppercase' }, 'Portals'),
            [['universities', `All ${taxonomy.universities.length || 29} Universities`], ['archive', 'Theses & Projects'], ['ideas', 'Idea Bank'], ['library', 'Books & Papers']].map(([k, l]) =>
              h('div', { key: k }, h('button', { onClick: () => navigateTo(k), className: 'text-slate-400 hover:text-white' }, l))
            )
          ),
          h('div', { className: 'space-y-1.5' },
            h('div', { className: 'font-bold text-white uppercase' }, 'Platform'),
            [['pricing', 'Subscription Plans'], ['similarity', 'Similarity Check'], ['ai', 'AI Advisor'], ['about', 'About']].map(([k, l]) =>
              h('div', { key: k }, h('button', { onClick: () => navigateTo(k), className: 'text-slate-400 hover:text-white' }, l))
            )
          ),
          h('div', { className: 'space-y-1.5' },
            h('div', { className: 'font-bold text-white uppercase' }, 'Connect'),
            h('div', null, h('a', { href: 'https://www.facebook.com/uniresearchbd/', target: '_blank', rel: 'noreferrer', className: 'text-emerald-400 hover:underline' }, 'Facebook: @uniresearchbd'))
          )
        )
      ),

      // ==================== WORK DETAIL + PAYWALL + PDF DOWNLOAD MODAL ====================
      selectedWork && h('div', { className: 'fixed inset-0 bg-slate-900/60 z-40 flex items-center justify-center p-4', onClick: () => setSelectedWork(null) },
        h('div', { className: 'bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl', onClick: (e) => e.stopPropagation() },
          h('div', { className: 'flex items-start justify-between gap-4' },
            h('div', { className: 'flex flex-wrap gap-1.5' },
              h(Badge, { tone: selectedWork.work_stage === 'ongoing' ? 'amber' : 'emerald' }, (selectedWork.work_stage || 'completed').toUpperCase()),
              selectedWork.university && h(Badge, { tone: 'sky' }, selectedWork.university.name),
              selectedWork.department && h(Badge, { tone: 'slate' }, selectedWork.department.short_name)
            ),
            h('button', { onClick: () => setSelectedWork(null), className: 'text-slate-400 hover:text-slate-700 font-bold' }, '✕')
          ),
          h('h2', { className: 'text-xl font-bold text-slate-900' }, selectedWork.title),
          h('p', { className: 'text-sm text-slate-700 leading-relaxed' }, selectedWork.abstract),
          selectedWork.is_locked
            ? h('div', { className: 'bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3 text-center' },
                h('div', { className: 'font-bold text-amber-950 text-sm' }, `🔒 Full Report Locked (${selectedWork.university?.short_name} — ${selectedWork.department?.short_name})`),
                h('p', { className: 'text-xs text-amber-900' }, 'Unlock this department to read the full abstract, methodology, repository link, and download uploaded PDF reports.'),
                h('button', {
                  onClick: () => openCheckout({ plan_type: 'single_department', university_id: selectedWork.university_id, department_id: selectedWork.department_id }),
                  className: 'px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800',
                }, 'Unlock Department Pass (৳29/month)')
              )
            : h('div', { className: 'space-y-3' },
                selectedWork.methodology_summary && h('div', { className: 'bg-slate-50 p-3.5 rounded-xl text-xs text-slate-700' }, h('strong', null, 'Methodology: '), selectedWork.methodology_summary),
                h('div', { className: 'text-xs text-slate-600 space-y-1' },
                  h('div', null, h('strong', null, 'Authors: '), (selectedWork.authors || []).map((a) => a.author_name).join(', ')),
                  selectedWork.supervisor_name && h('div', null, h('strong', null, 'Supervisor: '), selectedWork.supervisor_name)
                ),
                h('div', { className: 'bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2' },
                  h('div', { className: 'flex items-center justify-between' },
                    h('span', { className: 'text-xs font-bold text-slate-700' }, 'Cite This Work'),
                    h('div', { className: 'flex gap-2' },
                      h('button', { onClick: () => copyText(buildApaCitation(selectedWork), 'APA Citation'), className: 'px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold' }, 'Copy APA'),
                      h('button', { onClick: () => copyText(buildBibtexCitation(selectedWork), 'BibTeX'), className: 'px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-xs font-semibold' }, 'Copy BibTeX')
                    )
                  ),
                  h('div', { className: 'text-[11px] text-slate-600' }, buildApaCitation(selectedWork))
                ),
                h('div', { className: 'flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100' },
                  selectedWork.has_document && h('button', { onClick: () => handleDownloadDocument(selectedWork), className: 'px-3.5 py-2 rounded-xl bg-indigo-700 text-white text-xs font-bold' }, 'Download PDF Report'),
                  selectedWork.repository_url && h('a', { href: selectedWork.repository_url, target: '_blank', rel: 'noreferrer', className: 'px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold' }, 'View Repository'),
                  h('button', { onClick: () => saveToCollection('work', selectedWork.id), className: 'px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold' }, '+ Save')
                )
              )
        )
      ),

      // ==================== SUBSCRIPTION CHECKOUT MODAL (bKash / Nagad / Rocket / Card) ====================
      checkoutModal && h('div', { className: 'fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4', onClick: () => setCheckoutModal(false) },
        h('div', { className: 'bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl', onClick: (e) => e.stopPropagation() },
          h('div', { className: 'flex items-center justify-between' },
            h('h3', { className: 'text-lg font-extrabold text-slate-900' }, 'Unlock Cross-University Access'),
            h('button', { onClick: () => setCheckoutModal(false), className: 'text-slate-400 font-bold' }, '✕')
          ),
          h('form', { onSubmit: handleCheckoutSubmit, className: 'space-y-3' },
            h('div', { className: 'grid grid-cols-2 gap-2' },
              h('select', { value: checkoutForm.plan_type, onChange: (e) => setCheckoutForm({ ...checkoutForm, plan_type: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white font-semibold' },
                h('option', { value: 'single_department' }, 'Single Department Pass'),
                h('option', { value: 'university_all' }, 'Full University Pass'),
                h('option', { value: 'all_access' }, 'All-Bangladesh Pro')
              ),
              h('select', { value: checkoutForm.billing_cycle, onChange: (e) => setCheckoutForm({ ...checkoutForm, billing_cycle: e.target.value }), className: 'rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white font-semibold' },
                h('option', { value: 'monthly' }, 'Monthly (30 days)'),
                checkoutForm.plan_type !== 'university_all' && h('option', { value: 'semester' }, 'Semester (120 days)')
              )
            ),
            checkoutForm.plan_type !== 'all_access' && h('select', {
              required: true,
              value: checkoutForm.university_id,
              onChange: (e) => setCheckoutForm({ ...checkoutForm, university_id: e.target.value }),
              className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white',
            },
              h('option', { value: '' }, 'Select Target University *'),
              taxonomy.universities.map((u) => h('option', { key: u.id, value: u.id }, `${u.short_name} — ${u.name}`))
            ),
            checkoutForm.plan_type === 'single_department' && h('select', {
              required: true,
              value: checkoutForm.department_id,
              onChange: (e) => setCheckoutForm({ ...checkoutForm, department_id: e.target.value }),
              className: 'w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white',
            },
              h('option', { value: '' }, 'Select Target Department *'),
              taxonomy.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
            ),
            h('div', { className: 'grid grid-cols-4 gap-1.5' },
              [['bkash', 'bKash'], ['nagad', 'Nagad'], ['rocket', 'Rocket'], ['card', 'Card']].map(([m, label]) =>
                h('button', {
                  type: 'button',
                  key: m,
                  onClick: () => setCheckoutForm({ ...checkoutForm, payment_method: m }),
                  className: `py-2 rounded-xl text-xs font-bold border ${checkoutForm.payment_method === m ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-700 border-slate-200'}`,
                }, label)
              )
            ),
            h('input', {
              required: true,
              value: checkoutForm.payer_account,
              onChange: (e) => setCheckoutForm({ ...checkoutForm, payer_account: e.target.value }),
              placeholder: 'bKash / Nagad / Card Number *',
              className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
            }),
            selectedCheckoutPlan && h('div', { className: 'bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs' },
              h('span', { className: 'font-semibold text-emerald-900' }, selectedCheckoutPlan.name),
              h('span', { className: 'text-lg font-extrabold text-emerald-700' }, `৳${selectedCheckoutPlan.price_bdt}`)
            ),
            h('button', { type: 'submit', disabled: checkoutLoading, className: 'w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold' },
              checkoutLoading ? 'Processing Payment...' : `Pay ৳${selectedCheckoutPlan?.price_bdt || 29} & Unlock Now`
            )
          )
        )
      ),

      // ==================== AUTH MODAL (UNIVERSITY + STUDENT ID + PASSWORD) ====================
      authModal && h('div', { className: 'fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4', onClick: () => setAuthModal(false) },
        h('div', { className: 'bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto', onClick: (e) => e.stopPropagation() },
          h('div', { className: 'flex items-center justify-between' },
            h('h3', { className: 'text-lg font-extrabold text-slate-900' },
              authMode === 'login' ? 'Student Sign In'
                : authMode === 'register' ? 'Create University Student Profile'
                  : authMode === 'verify' ? 'Verify Email (6-Digit OTP)'
                    : authMode === 'forgot' ? 'Reset Password'
                      : 'Set New Password'
            ),
            h('button', { onClick: () => setAuthModal(false), className: 'text-slate-400 font-bold' }, '✕')
          ),

          authMode === 'login' && h('div', { className: 'grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold' },
            h('button', { type: 'button', onClick: () => setLoginMethod('student_id'), className: `py-1.5 rounded-lg ${loginMethod === 'student_id' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'University + Student ID'),
            h('button', { type: 'button', onClick: () => setLoginMethod('email'), className: `py-1.5 rounded-lg ${loginMethod === 'email' ? 'bg-white shadow text-emerald-800' : 'text-slate-500'}` }, 'Email Login')
          ),

          h('form', { onSubmit: handleAuthSubmit, className: 'space-y-3' },
            authMode === 'register' && h('input', { required: true, value: authForm.name, onChange: (e) => setAuthForm({ ...authForm, name: e.target.value }), placeholder: 'Full Name *', className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm' }),

            ((authMode === 'login' && loginMethod === 'student_id') || authMode === 'register') && h('select', {
              required: true,
              value: authForm.university_id,
              onChange: (e) => setAuthForm({ ...authForm, university_id: e.target.value }),
              className: 'w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white',
            },
              h('option', { value: '' }, 'Select Your University *'),
              authOptions.universities.map((u) => h('option', { key: u.id, value: u.id }, `${u.short_name} — ${u.name}`))
            ),

            authMode === 'register' && h('div', { className: 'grid grid-cols-2 gap-2' },
              h('select', { required: true, value: authForm.department_id, onChange: (e) => setAuthForm({ ...authForm, department_id: e.target.value }), className: 'rounded-xl border border-slate-300 px-2.5 py-2 text-xs bg-white' },
                h('option', { value: '' }, 'Department *'),
                authOptions.departments.map((d) => h('option', { key: d.id, value: d.id }, `${d.short_name} — ${d.name}`))
              ),
              h('input', { value: authForm.batch, onChange: (e) => setAuthForm({ ...authForm, batch: e.target.value }), placeholder: 'Batch (e.g. 2021)', className: 'rounded-xl border border-slate-300 px-2.5 py-2 text-xs' })
            ),

            ((authMode === 'login' && loginMethod === 'student_id') || authMode === 'register') && h('input', {
              required: true,
              value: authForm.student_id_number,
              onChange: (e) => setAuthForm({ ...authForm, student_id_number: e.target.value }),
              placeholder: 'University Student ID (e.g. 2005041) *',
              className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
            }),

            ((authMode === 'login' && loginMethod === 'email') || authMode !== 'login') && h('input', {
              required: true,
              type: 'email',
              value: authForm.email,
              onChange: (e) => setAuthForm({ ...authForm, email: e.target.value }),
              placeholder: 'Email Address *',
              className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
            }),

            (authMode === 'verify' || authMode === 'reset') && h('input', {
              required: true,
              maxLength: 6,
              value: authForm.otp,
              onChange: (e) => setAuthForm({ ...authForm, otp: e.target.value.replace(/\D/g, '') }),
              placeholder: '6-Digit Code *',
              className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-center font-mono text-lg tracking-widest',
            }),

            (authMode === 'login' || authMode === 'register' || authMode === 'reset') && h('input', {
              required: true,
              type: 'password',
              value: authForm.password,
              onChange: (e) => setAuthForm({ ...authForm, password: e.target.value }),
              placeholder: 'Password *',
              className: 'w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm',
            }),

            h('button', { type: 'submit', disabled: authLoading, className: 'w-full py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-bold hover:bg-emerald-800' },
              authLoading ? 'Please wait...'
                : authMode === 'login' ? 'Sign In'
                  : authMode === 'register' ? 'Create University Profile'
                    : authMode === 'verify' ? 'Verify OTP'
                      : authMode === 'forgot' ? 'Send Reset Code'
                        : 'Update Password'
            )
          ),

          h('div', { className: 'flex justify-between text-xs text-slate-500' },
            authMode === 'login' && h('button', { type: 'button', onClick: () => setAuthMode('forgot'), className: 'hover:underline' }, 'Forgot password?'),
            authMode === 'verify' && h('button', { type: 'button', onClick: handleResendOtp, className: 'text-emerald-700 font-semibold hover:underline' }, 'Resend OTP'),
            authMode === 'login'
              ? h('button', { type: 'button', onClick: () => setAuthMode('register'), className: 'text-emerald-700 font-bold hover:underline' }, 'New Student? Create Profile')
              : h('button', { type: 'button', onClick: () => setAuthMode('login'), className: 'text-emerald-700 font-bold hover:underline' }, 'Back to Sign In')
          ),

          h('div', { className: 'border-t border-slate-100 pt-3 space-y-1.5' },
            h('div', { className: 'text-[11px] font-semibold text-slate-500' }, 'Quick Demo Login (BUET Student ID: 2005041 / password):'),
            h('div', { className: 'flex flex-wrap gap-1.5' },
              h('button', { type: 'button', onClick: () => handleDemoLogin('student'), className: 'px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium' }, 'BUET Student'),
              h('button', { type: 'button', onClick: () => handleDemoLogin('supervisor'), className: 'px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-medium' }, 'Supervisor'),
              h('button', { type: 'button', onClick: () => handleDemoLogin('moderator'), className: 'px-2.5 py-1 rounded-lg bg-indigo-700 text-white text-xs font-medium' }, 'Moderator')
            )
          )
        )
      )
    );
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
