/* CCU STAGING test page. Staging backend only. No premium content, no production shell.
   Everything shown from the server is written with textContent (never innerHTML). Holds no secret; the anon key in config.js is public. */
(function () {
  "use strict";
  var STAGING_REF = "thxwbxibircmllyowvzl";
  var TERMS_VERSION = "2026-12-06", CONSENT_VERSION = "autorenew-2026-12-06";
  var CONSENT_TEXT = "I authorise automatic monthly charges of Rs 580 until I turn auto-renewal off.";
  var CFG = window.CCU_AUTH_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var sb = null, busy = false, lastOrderId = null;

  function show(id, on) { $(id).hidden = !on; }
  function msg(id, text, cls) { var e = $(id); e.textContent = text || ""; e.className = "msg" + (cls ? " " + cls : ""); }
  function dump(id, v) { $(id).textContent = v == null ? "-" : JSON.stringify(v, null, 2); }

  /* ---- hard guards: this page refuses to run against anything but ccu-staging, or on an unexpected host ---- */
  function guard() {
    var host = ""; try { host = new URL(CFG.supabaseUrl).hostname; } catch (e) {}
    $("backend").textContent = host || "config missing";
    $("origin").textContent = location.origin;
    var h = location.hostname, hostOk = h === "staging.criticalcareuniverse.in" || h === "localhost" || h === "127.0.0.1";
    var why = null;
    if (host !== STAGING_REF + ".supabase.co") why = "Blocked: config.js does not point at ccu-staging.";
    else if (CFG.environment !== "staging") why = "Blocked: config.js is not marked staging.";
    else if (!hostOk) why = "Blocked: this page only runs on staging.criticalcareuniverse.in (or localhost for local tests).";
    else if (!window.supabase || !window.supabase.createClient) why = "Blocked: the Supabase client did not load.";
    if (why) { $("guard").textContent = why; $("guard").hidden = false; return false; }
    return true;
  }

  async function token() { var g = await sb.auth.getSession(); return g.data && g.data.session ? g.data.session.access_token : null; }
  async function fn(name, body) {
    var t = await token();
    if (!t) return { ok: false, status: 401, data: null };
    try {
      var r = await fetch(CFG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/" + name, {
        method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + t, "apikey": CFG.supabaseAnonKey },
        body: JSON.stringify(body || {})
      });
      var j = null; try { j = await r.json(); } catch (e) {}
      return { ok: r.ok, status: r.status, data: j };
    } catch (e) { return { ok: false, status: 0, data: null, network: true }; }
  }

  /* ---- auth ---- */
  async function render() {
    var g = await sb.auth.getSession(), s = g.data && g.data.session, u = s && s.user;
    show("f-login", !u); show("who", !!u); show("s-pay", !!u); show("s-status", !!u);
    if (!u) { show("s-admin", false); return; }
    $("who-email").textContent = u.email || "";
    $("who-verified").textContent = u.email_confirmed_at ? "yes" : "NO (server will refuse)";
    $("who-verified").className = u.email_confirmed_at ? "ok" : "err";
    await refresh();
    probeAdmin();
  }
  async function login(ev) {
    ev.preventDefault(); msg("m-auth", "Signing in…");
    var r = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    $("password").value = "";
    if (r.error) return msg("m-auth", "Sign-in failed: " + (r.error.message || "error"), "err");
    msg("m-auth", ""); render();
  }
  async function logout() { await sb.auth.signOut(); ["o-ent", "o-pay", "o-order", "o-verify", "o-admin"].forEach(function (i) { dump(i, null); }); lastOrderId = null; msg("m-auth", "Signed out."); render(); }

  /* ---- status ---- */
  async function refresh() {
    msg("m-status", "Reading status…");
    var e = await fn("get-entitlement", {});
    dump("o-ent", e.data || { http: e.status, network: !!e.network });
    var body = lastOrderId ? { order_id: lastOrderId } : {};
    var p = await fn("get-payment-status", body);
    var d = p.data || { http: p.status, network: !!p.network };
    if (p.data) { dump("o-order", p.data.order || (lastOrderId ? "no row for " + lastOrderId : "no order selected yet")); var c = Object.assign({}, p.data); delete c.order; dump("o-pay", c); }
    else { dump("o-pay", d); }
    if (e.status === 403 && e.data && e.data.error === "email_not_verified") msg("m-status", "Email not verified: the server refused.", "err");
    else msg("m-status", e.ok ? "Updated " + new Date().toLocaleTimeString() : "Status call failed (HTTP " + e.status + ").", e.ok ? "ok" : "err");
  }

  /* ---- checkout ---- */
  function loadCheckout() {
    return new Promise(function (res, rej) {
      if (window.Razorpay) return res();
      var s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = res; s.onerror = function () { rej(new Error("checkout")); };
      document.head.appendChild(s);
    });
  }
  async function pay(mode) {
    if (busy) return; busy = true; setBusy(true); msg("m-pay", "Starting…");
    try {
      if (!$("c-terms").checked) return msg("m-pay", "Tick the terms box first.", "err");
      if (mode === "auto_renew" && !$("c-renew").checked) return msg("m-pay", "Tick the separate auto-renew consent box first.", "err");
      var o = await fn("create-payment-order", { mode: mode, accept_terms: true, auto_renew_consent: mode === "auto_renew", terms_version: TERMS_VERSION, consent_version: mode === "auto_renew" ? CONSENT_VERSION : undefined });
      if (!o.ok || !o.data) return msg("m-pay", "create-payment-order refused: HTTP " + o.status + " " + (o.data && o.data.error ? o.data.error : ""), "err");
      var d = o.data;
      if (typeof d.key_id !== "string" || d.key_id.indexOf("rzp_test_") !== 0) return msg("m-pay", "STOPPED: the server did not return a rzp_test_ key. No checkout opened.", "err");
      lastOrderId = d.order_id || null;
      await loadCheckout();
      var opts = { key: d.key_id, name: d.name, description: "[STAGING TEST] " + (d.description || ""), prefill: { email: d.prefill_email || "" }, theme: { color: "#b45309" },
        modal: { ondismiss: function () { msg("m-pay", "Checkout closed. Nothing is confirmed until the server says so."); refresh(); } },
        handler: function (resp) { confirm(mode, resp); } };
      if (mode === "auto_renew") opts.subscription_id = d.subscription_id; else { opts.order_id = d.order_id; opts.amount = d.amount; opts.currency = d.currency; }
      var rz = new window.Razorpay(opts);
      rz.on("payment.failed", function (r) { msg("m-pay", "Payment failed: " + String(r && r.error && r.error.description || "").slice(0, 160), "err"); refresh(); });
      msg("m-pay", "Checkout open (test mode).");
      rz.open();
    } catch (e) { msg("m-pay", "Could not start checkout.", "err"); }
    finally { busy = false; setBusy(false); }
  }
  async function confirm(mode, resp) {
    msg("m-pay", "Verifying with the server…");
    var body = { kind: mode === "auto_renew" ? "subscription" : "order", razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature };
    if (mode === "auto_renew") body.razorpay_subscription_id = resp.razorpay_subscription_id; else { body.razorpay_order_id = resp.razorpay_order_id; lastOrderId = resp.razorpay_order_id; }
    var r, tries = 0;
    for (;;) { r = await fn("verify-payment", body); if (r.data && r.data.status === "pending" && tries < 12) { tries++; await new Promise(function (x) { setTimeout(x, 4000); }); continue; } break; }
    dump("o-verify", r.data || { http: r.status });
    msg("m-pay", r.data && r.data.ok ? "Server confirmed the payment." : "Server did not confirm (HTTP " + r.status + ").", r.data && r.data.ok ? "ok" : "err");
    refresh();
  }
  async function cancel() {
    if (busy) return;
    if (!window.confirm("Cancel auto-renew for this STAGING test account?")) return;
    var r = await fn("cancel-auto-renew", {});
    dump("o-verify", r.data || { http: r.status }); msg("m-status", "cancel-auto-renew: HTTP " + r.status, r.ok ? "ok" : "err"); refresh();
  }
  function setBusy(b) { $("b-once").disabled = b; $("b-sub").disabled = b; }

  /* ---- admin (read-only actions only; the server decides who is an admin) ---- */
  async function probeAdmin() {
    var r = await fn("admin-access", { action: "get_config" });
    show("s-admin", r.ok);
  }
  async function adminTx(all) {
    var g = await sb.auth.getSession(), uid = g.data && g.data.session && g.data.session.user.id;
    var r = await fn("admin-access", { action: "transactions", query: all ? {} : { user_id: uid } });
    if (!r.ok || !r.data) return dump("o-admin", { http: r.status, error: r.data && r.data.error });
    dump("o-admin", (r.data.transactions || []).slice(0, 20).map(function (t) { return { order_id: t.order_id, transaction_id: t.transaction_id, status: t.payment_status, settlement: t.settlement_status, environment: t.environment, amount_paise: t.amount_paise, created_at: t.created_at }; }));
  }

  /* ---- start ---- */
  document.addEventListener("DOMContentLoaded", function () {
    $("v-terms").textContent = TERMS_VERSION; $("t-consent").textContent = CONSENT_TEXT;
    if (!guard()) return;
    sb = window.supabase.createClient(CFG.supabaseUrl.replace(/\/$/, ""), CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "ccu-staging-test-auth" } });
    $("f-login").addEventListener("submit", login); $("b-logout").addEventListener("click", logout);
    $("b-once").addEventListener("click", function () { pay("one_time"); }); $("b-sub").addEventListener("click", function () { pay("auto_renew"); });
    $("b-refresh").addEventListener("click", refresh); $("b-cancel").addEventListener("click", cancel);
    $("b-adm-tx").addEventListener("click", function () { adminTx(false); }); $("b-adm-all").addEventListener("click", function () { adminTx(true); });
    render();
  });
})();
