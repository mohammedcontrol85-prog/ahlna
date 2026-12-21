// طبقة بيانات صغيرة تكلم Google Apps Script وتعطي نفس واجهة قاعدة بيانات الداشبورد القديم
// (collection().add / doc(id).set|update|delete / onSnapshot).
window.AhlnaStore = (() => {
  const LS_API = "ahlna_api", LS_KEY = "ahlna_key";
  const cfg = () => ({ api: localStorage.getItem(LS_API) || (window.AHLNA && window.AHLNA.api) || "", key: localStorage.getItem(LS_KEY) || "" });

  function fail(j) { const e = new Error(j.error || "error"); e.code = j.error; return e; }

  async function get(api, key) {
    const r = await fetch(api + (api.includes("?") ? "&" : "?") + "key=" + encodeURIComponent(key), { cache: "no-store" });
    const j = await r.json();
    if (!j.ok) throw fail(j);
    return j;
  }

  function open(api, key) {
    const data = { entries: [], debts: [] }, subs = { entries: [], debts: [] };
    const emit = n => { const snap = { docs: data[n].map(x => ({ id: x.id, data: () => x })), metadata: { fromCache: false } }; subs[n].forEach(s => s.ok(snap)); };
    const emitErr = e => { for (const n in subs) subs[n].forEach(s => s.bad && s.bad(e)); };
    let pulling = null;
    async function pull() {
      if (pulling) return pulling;
      pulling = get(api, key).then(j => { data.entries = j.entries || []; data.debts = j.debts || []; emit("entries"); emit("debts"); })
        .catch(e => { emitErr(e); throw e; }).finally(() => { pulling = null; });
      return pulling;
    }
    async function post(b) {
      const r = await fetch(api, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({}, b, { key })) });
      const j = await r.json();
      if (!j.ok) throw fail(j);
      return j;
    }
    function collection(n) {
      return {
        add: async d => { const j = await post({ op: "add", col: n, data: d }); data[n].push(Object.assign({}, d, { id: j.id })); emit(n); return { id: j.id }; },
        doc: id => ({
          set: async d => { await post({ op: "set", col: n, id, data: d }); data[n] = data[n].filter(x => x.id !== id).concat(Object.assign({}, d, { id })); emit(n); },
          update: async d => { await post({ op: "update", col: n, id, data: d }); data[n] = data[n].map(x => x.id === id ? Object.assign({}, x, d) : x); emit(n); },
          delete: async () => { await post({ op: "delete", col: n, id }); data[n] = data[n].filter(x => x.id !== id); emit(n); },
        }),
        onSnapshot: (ok, bad) => { subs[n].push({ ok, bad }); },
      };
    }
    // تحديث تلقائي كل دقيقة وعند الرجوع للصفحة، حتى تبين إدخالات الأجهزة الثانية
    setInterval(() => { if (document.visibilityState === "visible") pull().catch(() => {}); }, 60000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pull().catch(() => {}); });
    return { collection, pull };
  }

  return {
    cfg,
    async login(api, key) { await get(api, key); localStorage.setItem(LS_API, api); localStorage.setItem(LS_KEY, key); },
    logout() { localStorage.removeItem(LS_KEY); },
    open,
  };
})();
