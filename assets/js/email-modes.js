(function () {
  "use strict";

  var F = window.EmailForensics || {};
  var el = F.el || function (tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined && txt !== null) n.textContent = String(txt);
    return n;
  };
  var clearNode = F.clearNode || function (n) {
    while (n && n.firstChild) n.removeChild(n.firstChild);
  };

  // =========================================================================
  // 1. Email Header Analyzer (#headerAnalyzerApp)
  // =========================================================================
  function initHeaderAnalyzer() {
    var root = document.getElementById("headerAnalyzerApp");
    if (!root) return;

    var inHeaders = document.getElementById("haRawHeaders");
    var analyzeBtn = document.getElementById("haAnalyzeBtn");
    var sampleBtn = document.getElementById("haSampleBtn");
    var clearBtn = document.getElementById("haClearBtn");
    var copyBtn = document.getElementById("haCopyBtn");

    var orbEl = document.getElementById("haSummaryOrb");
    var titleEl = document.getElementById("haSummaryTitle");
    var detailEl = document.getElementById("haSummaryDetail");
    var authGrid = document.getElementById("haAuthGrid");
    var hopsBody = document.getElementById("haHopsBody");
    var metaBox = document.getElementById("haMetaBox");

    var lastSummary = "";

    var SAMPLE_HEADERS = [
      "Return-Path: <bounce-4812@amaz0n-order-support.xyz>",
      "Authentication-Results: mx.inbox.example; spf=fail (sender IP 198.51.100.88 is not permitted) smtp.mailfrom=amaz0n-order-support.xyz; dkim=none; dmarc=fail (p=NONE) header.from=amazon.com",
      "Received: from mta-edge.amaz0n-order-support.xyz ([198.51.100.88]) by mx2.inbox.example with ESMTPS; Fri, 11 Dec 2026 06:12:40 +0000",
      "Received: from internal-relay.local ([10.24.8.15]) by mta-edge.amaz0n-order-support.xyz with ESMTP; Fri, 11 Dec 2026 06:12:37 +0000",
      "From: \"Amazon Order Team\" <orders@amazon.com>",
      "Reply-To: refund-verify@gmail.com",
      "Subject: Action Required: High-value order #408-992817 confirmation",
      "Message-ID: <88124.order@amaz0n-order-support.xyz>",
      "X-Mailer: BulkMailEngine 4.2",
      "Date: Fri, 11 Dec 2026 06:12:35 +0000"
    ].join("\n");

    function render() {
      var raw = inHeaders ? inHeaders.value.trim() : "";
      if (!raw) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = "Paste Raw Email Headers (.eml / Show Original)";
        if (detailEl) detailEl.textContent = "Extracts SPF/DKIM/DMARC stamps, Return-Path vs From alignment, and Received server hops locally.";
        if (authGrid) clearNode(authGrid);
        if (hopsBody) clearNode(hopsBody);
        if (metaBox) clearNode(metaBox);
        lastSummary = "";
        return;
      }

      var parsed = F.parseRawEmail(raw);
      var auth = F.parseAuthResults(parsed.authResults, parsed.receivedSpf, parsed.dkimDomains, parsed.from.domain);
      var idRes = F.analyzeIdentity(parsed.from, parsed.replyTo, parsed.returnPath, parsed.from.displayName);

      var failCount = (auth.spf === "fail" || auth.spf === "softfail" ? 1 : 0) +
        (auth.dkim === "fail" ? 1 : 0) +
        (auth.dmarc === "fail" ? 1 : 0) +
        (idRes.score >= 25 ? 1 : 0);

      var state = failCount >= 2 ? "err" : (failCount === 1 || auth.spf === "unverified" ? "warn" : "ok");
      if (orbEl) orbEl.className = "status-orb " + state;
      if (titleEl) {
        titleEl.textContent = state === "err"
          ? "Header Spoofing or Authentication Failure Detected"
          : (state === "warn" ? "Partial Header Alignment / Review Hops" : "Headers Aligned and Authenticated");
      }
      if (detailEl) {
        detailEl.textContent = "Parsed " + parsed.headerList.length + " header lines and " + parsed.receivedHops.length + " Received relay hops.";
      }

      if (authGrid) {
        clearNode(authGrid);
        var cards = [
          { label: "SPF", val: auth.spf.toUpperCase(), sub: parsed.returnPath.domain || "No Return-Path", st: auth.spf === "pass" ? "ok" : (auth.spf === "fail" || auth.spf === "softfail" ? "err" : "warn") },
          { label: "DKIM", val: auth.dkim.toUpperCase(), sub: parsed.dkimDomains.length ? "d=" + parsed.dkimDomains.join(", ") : "No DKIM-Signature", st: auth.dkim === "pass" ? "ok" : (auth.dkim === "fail" ? "err" : "warn") },
          { label: "DMARC", val: auth.dmarc.toUpperCase(), sub: parsed.from.domain ? "From: @" + parsed.from.domain : "No From header", st: auth.dmarc === "pass" ? "ok" : (auth.dmarc === "fail" ? "err" : "warn") },
          { label: "Identity / Reply-To", val: idRes.status, sub: parsed.replyTo.email ? "Reply-To: " + parsed.replyTo.email : "No Reply-To override", st: idRes.score >= 28 ? "err" : (idRes.score >= 12 ? "warn" : "ok") }
        ];
        for (var c = 0; c < cards.length; c++) {
          var card = el("div", "kpi-card state-" + cards[c].st);
          card.appendChild(el("div", "kpi-label", cards[c].label));
          card.appendChild(el("div", "kpi-val", cards[c].val));
          card.appendChild(el("div", "kpi-sub", cards[c].sub));
          authGrid.appendChild(card);
        }
      }

      if (hopsBody) {
        clearNode(hopsBody);
        if (parsed.receivedHops.length === 0) {
          var emptyTr = el("tr");
          var emptyTd = el("td", "", "No Received: headers found in pasted snippet.");
          emptyTd.colSpan = 5;
          emptyTr.appendChild(emptyTd);
          hopsBody.appendChild(emptyTr);
        } else {
          // Display bottom-to-top (originating server first -> receiving MX last)
          var ordered = parsed.receivedHops.slice().reverse();
          for (var h = 0; h < ordered.length; h++) {
            var hop = ordered[h];
            var tr = el("tr");
            tr.appendChild(el("td", "", String(h + 1)));
            tr.appendChild(el("td", "", hop.fromHost || "(unspecified)"));
            tr.appendChild(el("td", "", hop.byHost || "(unspecified)"));
            tr.appendChild(el("td", "", hop.ip || "N/A"));
            tr.appendChild(el("td", "", hop.timestamp || "(no timestamp)"));
            hopsBody.appendChild(tr);
          }
        }
      }

      if (metaBox) {
        clearNode(metaBox);
        var metaPairs = [
          ["From", parsed.from.email ? (parsed.from.displayName ? parsed.from.displayName + " <" + parsed.from.email + ">" : parsed.from.email) : "(missing)"],
          ["Return-Path", parsed.returnPath.email || "(missing)"],
          ["Reply-To", parsed.replyTo.email || "(same as From)"],
          ["Subject", parsed.subject || "(missing)"],
          ["Message-ID", parsed.messageId || "(missing)"],
          ["X-Mailer / User-Agent", ((parsed.headers["x-mailer"] || [])[0] || (parsed.headers["user-agent"] || [])[0] || "(not disclosed)")]
        ];
        for (var m = 0; m < metaPairs.length; m++) {
          var row = el("div", "dns-row");
          row.appendChild(el("strong", "", metaPairs[m][0]));
          row.appendChild(el("span", "dns-val", metaPairs[m][1]));
          metaBox.appendChild(row);
        }
      }

      lastSummary = [
        "=== Email Header Analysis ===",
        "From: " + (parsed.from.email || "(missing)"),
        "Return-Path: " + (parsed.returnPath.email || "(missing)"),
        "Reply-To: " + (parsed.replyTo.email || "(none)"),
        "SPF: " + auth.spf + " | DKIM: " + auth.dkim + " | DMARC: " + auth.dmarc,
        "Received Hops: " + parsed.receivedHops.length
      ].join("\n");
    }

    if (analyzeBtn) analyzeBtn.addEventListener("click", render);
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      if (inHeaders) inHeaders.value = SAMPLE_HEADERS;
      render();
    });
    if (clearBtn) clearBtn.addEventListener("click", function () {
      if (inHeaders) inHeaders.value = "";
      render();
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (lastSummary && window.emailCopyText) window.emailCopyText(lastSummary, copyBtn);
    });
    render();
  }

  // =========================================================================
  // 2. Phishing Link & Punycode Checker (#linkCheckerApp)
  // =========================================================================
  function initLinkChecker() {
    var root = document.getElementById("linkCheckerApp");
    if (!root) return;

    var inUrl = document.getElementById("lcUrlInput");
    var inAnchor = document.getElementById("lcAnchorInput");
    var checkBtn = document.getElementById("lcCheckBtn");
    var sampleBtn = document.getElementById("lcSampleBtn");
    var copyBtn = document.getElementById("lcCopyBtn");

    var orbEl = document.getElementById("lcVerdictOrb");
    var titleEl = document.getElementById("lcVerdictTitle");
    var detailEl = document.getElementById("lcVerdictDetail");
    var scoreValEl = document.getElementById("lcScoreVal");
    var breakdownList = document.getElementById("lcBreakdownList");

    var lastReport = "";

    function runCheck() {
      var rawUrl = inUrl ? inUrl.value.trim() : "";
      var rawAnchor = inAnchor ? inAnchor.value.trim() : "";
      if (!rawUrl) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = "Paste Any Suspicious URL or HTML Link";
        if (detailEl) detailEl.textContent = "Detects Punycode (xn--), Cyrillic homographs, IP hosts, shorteners, open redirects, and anchor text mismatches.";
        if (scoreValEl) scoreValEl.textContent = "--";
        if (breakdownList) clearNode(breakdownList);
        lastReport = "";
        return;
      }

      // If user pasted an HTML <a href="...">text</a> tag directly
      var htmlAnchorMatch = rawUrl.match(/<a\b[^>]*href\s*=\s*["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/i);
      var targetUrl = htmlAnchorMatch ? htmlAnchorMatch[1] : rawUrl;
      var anchorText = rawAnchor || (htmlAnchorMatch ? htmlAnchorMatch[2].replace(/<[^>]+>/g, "").trim() : "");

      var res = F.inspectUrl(targetUrl, anchorText);
      var risk = Math.min(100, res.score);
      var state = res.severity;

      if (orbEl) orbEl.className = "status-orb " + state;
      if (scoreValEl) scoreValEl.textContent = risk + " / 100";
      if (titleEl) {
        titleEl.textContent = state === "err"
          ? "High-Risk Phishing or Spoofed URL"
          : (state === "warn" ? "Suspicious Link Attributes Detected" : "No Obvious URL Spoofing Signals");
      }
      if (detailEl) {
        detailEl.textContent = "Target domain: " + (res.registrable || res.host || "invalid URL");
      }

      if (breakdownList) {
        clearNode(breakdownList);
        var rows = [
          { sev: "info", title: "Parsed Host & Registrable Domain", detail: "Host: " + (res.host || "none") + " | Registrable root: " + (res.registrable || "none") }
        ];
        if (res.flags.length === 0) {
          rows.push({ sev: "ok", title: "Clean Link Structure", detail: "HTTPS/domain format shows no Punycode, raw IP, shortener, lookalike, or anchor mismatch." });
        } else {
          for (var i = 0; i < res.flags.length; i++) {
            rows.push({ sev: res.severity, title: "Flag #" + (i + 1), detail: res.flags[i] });
          }
        }
        for (var r = 0; r < rows.length; r++) {
          var item = el("div", "finding-item sev-" + rows[r].sev);
          item.appendChild(el("div", "finding-head", rows[r].title));
          item.appendChild(el("div", "finding-detail", rows[r].detail));
          breakdownList.appendChild(item);
        }
      }

      lastReport = [
        "=== Phishing Link Inspection ===",
        "URL: " + res.href,
        "Anchor: " + (res.anchor || "(none)"),
        "Registrable Domain: " + (res.registrable || "(invalid)"),
        "Risk Score: " + risk + "/100",
        "Flags: " + (res.flags.length ? res.flags.join("; ") : "None")
      ].join("\n");
    }

    if (checkBtn) checkBtn.addEventListener("click", runCheck);
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      if (inUrl) inUrl.value = "https://xn--pypal-1qa.com/login/verify?redirect=https://paypal.com";
      if (inAnchor) inAnchor.value = "https://www.paypal.com/security";
      runCheck();
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (lastReport && window.emailCopyText) window.emailCopyText(lastReport, copyBtn);
    });
    runCheck();
  }

  // =========================================================================
  // 3. Sender Domain SPF, DMARC & MX Lookup (#spfDmarcApp)
  // =========================================================================
  function initSpfDmarcLookup() {
    var root = document.getElementById("spfDmarcApp");
    if (!root) return;

    var inDom = document.getElementById("sdDomainInput");
    var checkBtn = document.getElementById("sdCheckBtn");
    var sampleBtn = document.getElementById("sdSampleBtn");
    var copyBtn = document.getElementById("sdCopyBtn");

    var orbEl = document.getElementById("sdVerdictOrb");
    var titleEl = document.getElementById("sdVerdictTitle");
    var detailEl = document.getElementById("sdVerdictDetail");
    var kpiMx = document.getElementById("sdKpiMx");
    var kpiSpf = document.getElementById("sdKpiSpf");
    var kpiDmarc = document.getElementById("sdKpiDmarc");
    var kpiDkim = document.getElementById("sdKpiDkim");
    var recordsOut = document.getElementById("sdRecordsOut");

    var lastTxt = "";
    var seq = 0;

    function cleanDomainInput(val) {
      var s = String(val || "").trim().toLowerCase();
      if (s.indexOf("@") !== -1) s = s.split("@").pop();
      s = s.replace(/^https?:\/\//, "").split("/")[0].split(":")[0];
      return F.normalizeDomain(s);
    }

    function runLookup() {
      var mySeq = ++seq;
      var domain = cleanDomainInput(inDom ? inDom.value : "");
      if (!domain || domain.indexOf(".") === -1) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = "Enter a Sender Domain or Email Address";
        if (detailEl) detailEl.textContent = "Queries live Cloudflare 1.1.1.1 DoH for MX, SPF (TXT), _dmarc TXT, and common DKIM selectors.";
        return;
      }

      if (orbEl) orbEl.className = "status-orb";
      if (titleEl) titleEl.textContent = "Querying Cloudflare 1.1.1.1 DoH for " + domain + "...";
      if (detailEl) detailEl.textContent = "Checking MX, v=spf1, _dmarc." + domain + ", and default/google/selector1 DKIM selectors.";

      Promise.all([
        F.inspectSenderDns(domain),
        F.queryDoH("default._domainkey." + domain, "TXT"),
        F.queryDoH("google._domainkey." + domain, "TXT"),
        F.queryDoH("selector1._domainkey." + domain, "TXT")
      ]).then(function (all) {
        if (mySeq !== seq) return;
        var dns = all[0];
        var dkimFound = [];
        var selectors = ["default", "google", "selector1"];
        for (var i = 1; i <= 3; i++) {
          var ans = (all[i] && all[i].Answer) || [];
          for (var a = 0; a < ans.length; a++) {
            if (ans[a].type === 16 || ans[a].type === 5) {
              dkimFound.push(selectors[i - 1] + "._domainkey");
              break;
            }
          }
        }

        if (dns.offline) {
          if (orbEl) orbEl.className = "status-orb warn";
          if (titleEl) titleEl.textContent = "Live DoH Lookup Unavailable";
          if (detailEl) detailEl.textContent = "Could not reach cloudflare-dns.com (" + dns.error + "). Check network/firewall.";
          return;
        }

        if (dns.nxdomain) {
          if (orbEl) orbEl.className = "status-orb err";
          if (titleEl) titleEl.textContent = "Domain Does Not Exist (NXDOMAIN)";
          if (detailEl) detailEl.textContent = domain + " has no live DNS records. Any email claiming this domain is fake.";
        } else {
          var hasSpf = dns.spf.length > 0;
          var hasDmarc = dns.dmarc.length > 0;
          var dmarcStrict = hasDmarc && /p=(reject|quarantine)/i.test(dns.dmarc[0]);
          var st = (hasSpf && hasDmarc && dmarcStrict) ? "ok" : ((hasSpf || hasDmarc) ? "warn" : "err");
          if (orbEl) orbEl.className = "status-orb " + st;
          if (titleEl) {
            titleEl.textContent = st === "ok"
              ? "Strong Email Authentication Policy (" + domain + ")"
              : (st === "warn" ? "Partial SPF / DMARC Posture (" + domain + ")" : "Unprotected Domain: Missing SPF & DMARC");
          }
          if (detailEl) {
            detailEl.textContent = st === "ok"
              ? "Domain publishes MX, SPF, and an enforced DMARC policy (quarantine/reject)."
              : "Missing or weak p=none policies allow attackers to spoof this domain more easily.";
          }
        }

        if (kpiMx) kpiMx.textContent = dns.mx.length ? dns.mx.length + " MX" : "None";
        if (kpiSpf) {
          if (!dns.spf.length) kpiSpf.textContent = "Missing";
          else if (/-all\b/i.test(dns.spf[0])) kpiSpf.textContent = "HardFail (-all)";
          else if (/~all\b/i.test(dns.spf[0])) kpiSpf.textContent = "SoftFail (~all)";
          else kpiSpf.textContent = "Present";
        }
        if (kpiDmarc) {
          if (!dns.dmarc.length) kpiDmarc.textContent = "Missing";
          else if (/p=reject/i.test(dns.dmarc[0])) kpiDmarc.textContent = "p=reject";
          else if (/p=quarantine/i.test(dns.dmarc[0])) kpiDmarc.textContent = "p=quarantine";
          else kpiDmarc.textContent = "p=none (Monitor)";
        }
        if (kpiDkim) kpiDkim.textContent = dkimFound.length ? dkimFound.join(", ") : "Custom selector";

        var outLines = [
          "Domain: " + domain,
          "Status: " + (dns.nxdomain ? "NXDOMAIN" : "Active"),
          "",
          "[MX Records]",
          dns.mx.length ? dns.mx.join("\n") : "(none)",
          "",
          "[SPF Record]",
          dns.spf.length ? dns.spf.join("\n") : "(none published)",
          "",
          "[DMARC Record (_dmarc." + domain + ")]",
          dns.dmarc.length ? dns.dmarc.join("\n") : "(none published)",
          "",
          "[Probed DKIM Selectors]",
          dkimFound.length ? dkimFound.join(", ") : "No record at default/google/selector1 (sender may use another custom selector)"
        ];
        lastTxt = outLines.join("\n");
        if (recordsOut) recordsOut.textContent = lastTxt;
      });
    }

    if (checkBtn) checkBtn.addEventListener("click", runLookup);
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      if (inDom) inDom.value = "paypal.com";
      runLookup();
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (lastTxt && window.emailCopyText) window.emailCopyText(lastTxt, copyBtn);
    });
    runLookup();
  }

  // =========================================================================
  // 4. Disposable & Temporary Email Checker (#disposableApp)
  // =========================================================================
  var DISPOSABLE_DOMAINS = {
    "10minutemail.com": 1, "10minutemail.net": 1, "10minutemail.org": 1, "10minmail.com": 1,
    "20minutemail.com": 1, "2prong.com": 1, "33mail.com": 1, "anonbox.net": 1,
    "antispam.de": 1, "armyspy.com": 1, "binkmail.com": 1, "bobmail.info": 1,
    "bofthew.com": 1, "boun.cr": 1, "bouncr.com": 1, "burnermail.io": 1,
    "chacuo.net": 1, "cool.fr.nf": 1, "courriel.fr.nf": 1, "cuvox.de": 1,
    "dacoolest.com": 1, "dandikmail.com": 1, "dayrep.com": 1, "dcemail.com": 1,
    "deadaddress.com": 1, "discard.email": 1, "discardmail.com": 1, "discardmail.de": 1,
    "disposable.com": 1, "disposableaddress.com": 1, "disposableemailaddresses.com": 1,
    "disposableinbox.com": 1, "disposeamail.com": 1, "disposemail.com": 1,
    "dispostable.com": 1, "dodgeit.com": 1, "dodgit.com": 1, "dontreg.com": 1,
    "dontsendmespam.de": 1, "dropmail.me": 1, "dump-email.info": 1, "dumpmail.de": 1,
    "e4ward.com": 1, "einrot.com": 1, "email60.com": 1, "emailigo.de": 1,
    "emailinfive.com": 1, "emailmiser.com": 1, "emailondeck.com": 1, "emailproxsy.com": 1,
    "emailsensei.com": 1, "emailtemporario.com.br": 1, "emailthe.net": 1, "emailtmp.com": 1,
    "emailwarden.com": 1, "emailx.at.hm": 1, "emailxfer.com": 1, "emz.net": 1,
    "evopo.com": 1, "explodemail.com": 1, "fakeinbox.com": 1, "fakeinformation.com": 1,
    "fakemail.fr": 1, "fakemailgenerator.com": 1, "fastacura.com": 1, "filzmail.com": 1,
    "fleckens.hu": 1, "frapmail.com": 1, "fux0ringduh.com": 1, "garliclife.com": 1,
    "get1mail.com": 1, "get2mail.fr": 1, "getairmail.com": 1, "getnada.com": 1,
    "getonemail.com": 1, "ghosttexter.de": 1, "girlsundertheinfluence.com": 1,
    "gishpuppy.com": 1, "great-host.in": 1, "greensloth.com": 1, "grr.la": 1,
    "guerrillamail.biz": 1, "guerrillamail.com": 1, "guerrillamail.de": 1,
    "guerrillamail.info": 1, "guerrillamail.net": 1, "guerrillamail.org": 1,
    "guerrillamailblock.com": 1, "gustr.com": 1, "harakirimail.com": 1, "hat-geld.de": 1,
    "hatespam.org": 1, "hidemail.de": 1, "hidzz.com": 1, "hmamail.com": 1,
    "hopemail.biz": 1, "ieatspam.eu": 1, "ieatspam.info": 1, "ihateyoualot.info": 1,
    "imails.info": 1, "inboxalias.com": 1, "inboxbear.com": 1, "inboxclean.com": 1,
    "inboxclean.org": 1, "incognitomail.com": 1, "incognitomail.net": 1, "incognitomail.org": 1,
    "insorg-mail.info": 1, "instant-mail.de": 1, "ipoo.org": 1, "irish2me.com": 1,
    "jetable.com": 1, "jetable.fr.nf": 1, "jetable.net": 1, "jetable.org": 1,
    "jnxjn.com": 1, "jourrapide.com": 1, "kasmail.com": 1, "keepmymail.com": 1,
    "killmail.com": 1, "killmail.net": 1, "klassmaster.com": 1, "klzlk.com": 1,
    "kurzepost.de": 1, "letthemeatspam.com": 1, "lhsdv.com": 1, "lifebyfood.com": 1,
    "link2mail.net": 1, "litedrop.com": 1, "lol.ovpn.to": 1, "lookugly.com": 1,
    "lortemail.dk": 1, "lr78.com": 1, "m4ilweb.info": 1, "mail-temporaire.fr": 1,
    "mail.by": 1, "mail.mezimages.net": 1, "mail2rss.org": 1, "mailbidon.com": 1,
    "mailblocks.com": 1, "mailcatch.com": 1, "maildrop.cc": 1, "maileater.com": 1,
    "mailexpire.com": 1, "mailfa.tk": 1, "mailforspam.com": 1, "mailfreeonline.com": 1,
    "mailguard.me": 1, "mailin8r.com": 1, "mailinater.com": 1, "mailinator.com": 1,
    "mailinator.net": 1, "mailinator.org": 1, "mailinator2.com": 1, "mailincubator.com": 1,
    "mailismagic.com": 1, "mailme.lv": 1, "mailmetrash.com": 1, "mailmoat.com": 1,
    "mailnesia.com": 1, "mailnull.com": 1, "mailpick.biz": 1, "mailproxsy.com": 1,
    "mailquack.com": 1, "mailrock.biz": 1, "mailsac.com": 1, "mailscrap.com": 1,
    "mailshell.com": 1, "mailsiphon.com": 1, "mailtemp.info": 1, "mailtothis.com": 1,
    "mailzilla.com": 1, "makemetheking.com": 1, "mintemail.com": 1, "moakt.com": 1,
    "mohmal.com": 1, "moncourrier.fr.nf": 1, "monemail.fr.nf": 1, "monmail.fr.nf": 1,
    "mt2009.com": 1, "mt2014.com": 1, "mytemp.email": 1, "mytrashmail.com": 1,
    "nervmich.net": 1, "nervtmich.net": 1, "netmails.com": 1, "netmails.net": 1,
    "netzidiot.de": 1, "no-spam.ws": 1, "nobulk.com": 1, "noclickemail.com": 1,
    "nogmailspam.info": 1, "nomail.xl.cx": 1, "nomail2me.com": 1, "nomorespamemails.com": 1,
    "nospam.ze.tc": 1, "nospam4.us": 1, "nospamfor.us": 1, "nospamthanks.info": 1,
    "notmailinator.com": 1, "nowmymail.com": 1, "nurfuerspam.de": 1,
    "nwldx.com": 1, "objectmail.com": 1, "obobbo.com": 1, "oneoffemail.com": 1,
    "onewaymail.com": 1, "online.ms": 1, "oopi.org": 1, "ordinaryamerican.net": 1,
    "otherinbox.com": 1, "ourklips.com": 1, "outlawspam.com": 1, "ovpn.to": 1,
    "owlpic.com": 1, "pancakemail.com": 1, "pjjkp.com": 1, "plexolan.de": 1,
    "pokemail.net": 1, "politikerclub.de": 1, "poofy.org": 1,
    "pookmail.com": 1, "privacy.net": 1, "proxymail.eu": 1, "prtnx.com": 1,
    "putthisinyourspamdatabase.com": 1, "quickinbox.com": 1, "rcpt.at": 1,
    "recode.me": 1, "recursor.net": 1, "regbypass.com": 1, "rhyta.com": 1,
    "rmqkr.net": 1, "rppkn.com": 1, "rtrtr.com": 1, "s0ny.net": 1,
    "safe-mail.net": 1, "safetymail.info": 1, "safetypost.de": 1, "sandelf.de": 1,
    "saynotospams.com": 1, "selfdestructingmail.com": 1, "sendspamhere.com": 1,
    "sharklasers.com": 1, "shieldedmail.com": 1, "shiftmail.com": 1, "shitmail.me": 1,
    "shortmail.net": 1, "sibmail.com": 1, "skeefmail.com": 1, "slaskpost.se": 1,
    "slopsbox.com": 1, "smellfear.com": 1, "snakemail.com": 1, "sneakemail.com": 1,
    "sofimail.com": 1, "sofort-mail.de": 1, "sogetthis.com": 1, "soodonims.com": 1,
    "spam.la": 1, "spam4.me": 1, "spamavert.com": 1, "spambob.com": 1,
    "spambob.net": 1, "spambob.org": 1, "spambog.com": 1, "spambog.de": 1,
    "spambog.ru": 1, "spambox.info": 1, "spambox.us": 1, "spamcannon.com": 1,
    "spamcannon.net": 1, "spamcon.org": 1, "spamcorptastic.com": 1, "spamcowboy.com": 1,
    "spamday.com": 1, "spamex.com": 1, "spamfree24.com": 1, "spamfree24.de": 1,
    "spamfree24.org": 1, "spamgourmet.com": 1, "spamherelots.com": 1, "spamhereplease.com": 1,
    "spamhole.com": 1, "spamify.com": 1, "spaminator.de": 1, "spamkill.info": 1,
    "spaml.com": 1, "spaml.de": 1, "spammotel.com": 1, "spamobox.com": 1,
    "spamspot.com": 1, "spamthis.co.uk": 1, "spamthisplease.com": 1, "spamtrail.com": 1,
    "supergreatmail.com": 1, "supermailer.jp": 1, "suremail.info": 1, "teewars.org": 1,
    "teleworm.com": 1, "teleworm.us": 1, "temp-mail.org": 1, "temp-mail.ru": 1,
    "tempail.com": 1, "tempalias.com": 1, "tempe-mail.com": 1, "tempemail.biz": 1,
    "tempemail.co.za": 1, "tempemail.com": 1, "tempemail.net": 1, "tempinbox.co.uk": 1,
    "tempinbox.com": 1, "tempmail.eu": 1, "tempmail.it": 1, "tempmail2.com": 1,
    "tempmailer.com": 1, "tempmailo.com": 1, "tempomail.fr": 1, "temporarily.de": 1,
    "temporarioemail.com.br": 1, "temporaryemail.net": 1, "temporaryforwarding.com": 1,
    "temporaryinbox.com": 1, "tempr.email": 1, "thanksnospam.info": 1, "thankyou2010.com": 1,
    "thisisnotmyrealemail.com": 1, "throwawayemailaddress.com": 1, "throwawaymail.com": 1,
    "tilien.com": 1, "tmailinator.com": 1, "tradermail.info": 1, "trash-amil.com": 1,
    "trash-mail.at": 1, "trash-mail.com": 1, "trash-mail.de": 1, "trash2009.com": 1,
    "trashemail.de": 1, "trashmail.at": 1, "trashmail.com": 1, "trashmail.de": 1,
    "trashmail.me": 1, "trashmail.net": 1, "trashmail.org": 1, "trashymail.com": 1,
    "trbvm.com": 1, "twinmail.de": 1, "tyldd.com": 1, "uggsrock.com": 1,
    "upliftnow.com": 1, "uplipht.com": 1, "venompen.com": 1, "veryrealemail.com": 1,
    "viditag.com": 1, "viewcastmedia.com": 1, "viewcastmedia.net": 1, "wegwerfadresse.de": 1,
    "wegwerfemail.de": 1, "wegwerfmail.de": 1, "wegwerfmail.net": 1, "wegwerfmail.org": 1,
    "wetrainbayarea.com": 1, "wetrainbayarea.org": 1, "wh4f.org": 1, "whyspam.me": 1,
    "willselfdestruct.com": 1, "winemaven.info": 1, "wronghead.com": 1, "wuzup.net": 1,
    "wuzupmail.net": 1, "xagloo.com": 1, "xemaps.com": 1, "xents.com": 1,
    "xmaily.com": 1, "xoxy.net": 1, "yopmail.com": 1, "yopmail.fr": 1,
    "yopmail.net": 1, "yourdomain.com": 1, "ypmail.webarnak.fr.eu.org": 1,
    "yuurok.com": 1, "zehnminutenmail.de": 1, "zippymail.info": 1, "zoemail.org": 1
  };

  var PRIVACY_RELAY_DOMAINS = {
    "anonaddy.me": 1, "addy.io": 1, "simplelogin.co": 1, "simplelogin.com": 1,
    "slmail.me": 1, "duck.com": 1, "privaterelay.appleid.com": 1, "mozmail.com": 1
  };

  var ROLE_LOCALS = {
    "admin": 1, "administrator": 1, "support": 1, "noreply": 1, "no-reply": 1,
    "info": 1, "sales": 1, "billing": 1, "contact": 1, "postmaster": 1, "abuse": 1
  };

  function initDisposableChecker() {
    var root = document.getElementById("disposableApp");
    if (!root) return;

    var inEmail = document.getElementById("deEmailInput");
    var checkBtn = document.getElementById("deCheckBtn");
    var sampleBtn = document.getElementById("deSampleBtn");
    var copyBtn = document.getElementById("deCopyBtn");

    var orbEl = document.getElementById("deVerdictOrb");
    var titleEl = document.getElementById("deVerdictTitle");
    var detailEl = document.getElementById("deVerdictDetail");
    var kpiSyntax = document.getElementById("deKpiSyntax");
    var kpiType = document.getElementById("deKpiType");
    var kpiMx = document.getElementById("deKpiMx");
    var kpiRisk = document.getElementById("deKpiRisk");
    var detailsList = document.getElementById("deDetailsList");

    var lastReport = "";
    var seq = 0;

    function runCheck() {
      var mySeq = ++seq;
      var raw = inEmail ? inEmail.value.trim() : "";
      if (!raw) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = "Enter an Email Address or Domain";
        if (detailEl) detailEl.textContent = "Checks syntax, 300+ known disposable burner domains, privacy relays, role accounts, and live MX records.";
        return;
      }

      var isDomainOnly = raw.indexOf("@") === -1;
      var emailStr = isDomainOnly ? ("check@" + raw) : raw;
      var syntaxValid = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,24}$/i.test(emailStr);
      var parsed = F.extractEmailAddress(emailStr);
      var domain = parsed.domain || F.normalizeDomain(raw);
      var reg = F.getRegistrableDomain(domain);
      var local = parsed.local.toLowerCase();

      var isDisposable = DISPOSABLE_DOMAINS[domain] === 1 || DISPOSABLE_DOMAINS[reg] === 1;
      var isRelay = PRIVACY_RELAY_DOMAINS[domain] === 1 || PRIVACY_RELAY_DOMAINS[reg] === 1;
      var isFree = F.FREE_WEBMAIL_DOMAINS && F.FREE_WEBMAIL_DOMAINS[reg] === 1;
      var isRole = !isDomainOnly && ROLE_LOCALS[local] === 1;

      if (kpiSyntax) kpiSyntax.textContent = isDomainOnly ? "Domain Input" : (syntaxValid ? "Valid RFC" : "Invalid");
      if (kpiType) {
        kpiType.textContent = isDisposable ? "Disposable" : (isRelay ? "Privacy Relay" : (isFree ? "Free Webmail" : "Custom / Corp"));
      }
      if (kpiMx) kpiMx.textContent = "Checking...";

      F.inspectSenderDns(domain).then(function (dns) {
        if (mySeq !== seq) return;
        var hasMx = !dns.offline && !dns.nxdomain && dns.mx && dns.mx.length > 0;
        if (kpiMx) {
          kpiMx.textContent = dns.offline ? "DoH Offline" : (dns.nxdomain ? "NXDOMAIN" : (hasMx ? dns.mx.length + " Active" : "No MX"));
        }

        var riskState = "ok";
        var riskLabel = "Low Risk";
        var title = "Valid Non-Disposable Email Domain";
        var detail = "Domain '" + domain + "' is not on the disposable burner list and publishes live MX mail servers.";

        if (!syntaxValid) {
          riskState = "err";
          riskLabel = "Invalid Syntax";
          title = "Malformed Email Address Syntax";
          detail = "Input fails basic RFC email address structure checks.";
        } else if (isDisposable) {
          riskState = "err";
          riskLabel = "Burner / Temp";
          title = "Disposable Temporary Email Detected";
          detail = "Domain '" + domain + "' is a known temporary/burner inbox service often blocked during account signups.";
        } else if (dns.nxdomain || (!dns.offline && !hasMx)) {
          riskState = "err";
          riskLabel = "Undeliverable";
          title = dns.nxdomain ? "Domain Does Not Exist (NXDOMAIN)" : "No MX Mail Exchanger Found";
          detail = "Live 1.1.1.1 DoH lookup found no active mail routing for '" + domain + "'.";
        } else if (isRelay) {
          riskState = "warn";
          riskLabel = "Privacy Alias";
          title = "Masked Privacy Relay Address";
          detail = "Domain '" + domain + "' forwards mail to a real inbox via a privacy alias service (legitimate privacy tool, not a disposable throwaway).";
        } else if (isRole) {
          riskState = "warn";
          riskLabel = "Role Address";
          title = "Role-Based Inbox Detected";
          detail = "Prefix '" + local + "@' belongs to a shared group mailbox rather than a personal user account.";
        }

        if (orbEl) orbEl.className = "status-orb " + riskState;
        if (titleEl) titleEl.textContent = title;
        if (detailEl) detailEl.textContent = detail;
        if (kpiRisk) kpiRisk.textContent = riskLabel;

        if (detailsList) {
          clearNode(detailsList);
          var notes = [
            { sev: syntaxValid ? "ok" : "err", title: "Syntax Check", detail: isDomainOnly ? "Checked domain '" + domain + "'." : (syntaxValid ? "Address matches standard user@domain.tld format." : "Invalid characters or missing TLD.") },
            { sev: isDisposable ? "err" : (isRelay ? "warn" : "ok"), title: "Burner Database Match", detail: isDisposable ? "Matched known disposable inbox provider (" + reg + ")." : (isRelay ? "Matched masked privacy relay provider." : "Not found in disposable inbox database.") },
            { sev: hasMx ? "ok" : "err", title: "Live 1.1.1.1 MX Mail Server Verification", detail: dns.offline ? "Offline/blocked." : (hasMx ? "Active MX: " + dns.mx.slice(0, 3).join(", ") : "No MX record published; mail cannot be delivered.") }
          ];
          for (var n = 0; n < notes.length; n++) {
            var item = el("div", "finding-item sev-" + notes[n].sev);
            item.appendChild(el("div", "finding-head", notes[n].title));
            item.appendChild(el("div", "finding-detail", notes[n].detail));
            detailsList.appendChild(item);
          }
        }

        lastReport = [
          "=== Disposable Email Check ===",
          "Input: " + raw,
          "Classification: " + (kpiType ? kpiType.textContent : ""),
          "Risk: " + riskLabel,
          "Live MX: " + (hasMx ? dns.mx.join(", ") : "None / Offline")
        ].join("\n");
      });
    }

    if (checkBtn) checkBtn.addEventListener("click", runCheck);
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      if (inEmail) inEmail.value = "temp.user94@mailinator.com";
      runCheck();
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (lastReport && window.emailCopyText) window.emailCopyText(lastReport, copyBtn);
    });
    runCheck();
  }

  // =========================================================================
  // 5. Fake Email Examples & Scam Pattern Lab (#examplesLabApp)
  // =========================================================================
  var SCAM_EXAMPLES = [
    {
      id: "paypal",
      category: "brand",
      title: "PayPal Account Limited (Lookalike Domain + Anchor Spoof)",
      preset: "paypal",
      from: "\"PayPal Account Security\" <service@paypa1-secure-billing.com>",
      subject: "URGENT: Your PayPal account is limited within 24 hours",
      redFlags: [
        "Digit '1' replaces 'l' in paypa1-secure-billing.com",
        "Reply-To points to a free @gmail.com address",
        "Anchor text shows paypal.com while href leads to a raw IP address"
      ],
      snippet: "We detected an unauthorized login. Verify your password within 24 hours to prevent permanent suspension."
    },
    {
      id: "google-tos",
      category: "brand",
      title: "Fake Google Terms of Service / Copyright Strike Wave",
      preset: "google",
      from: "\"Google Legal Compliance\" <notices@goog1e-policy-desk.xyz>",
      subject: "Final Warning: Terms of Service Violation & Copyright Strike",
      redFlags: [
        "Authentication-Results shows spf=softfail and dmarc=fail",
        "High-abuse .xyz TLD with 'goog1e' character substitution",
        "Uses bit.ly shortener behind a fake support.google.com link text"
      ],
      snippet: "Your Google Workspace account will be terminated in 24 hours unless you appeal and verify your OTP code."
    },
    {
      id: "m365-mfa",
      category: "credential",
      title: "Microsoft 365 Password Expiry & MFA Reset Trap",
      preset: "",
      from: "\"IT Helpdesk Notification\" <security@m1crosoft-auth-portal.top>",
      subject: "Password Expiration Notice: Keep your current password",
      redFlags: [
        "Impersonates internal IT on an external .top domain",
        "Urgency claim that corporate email access stops at midnight",
        "Links to an adversary-in-the-middle (AiTM) login proxy"
      ],
      snippet: "Your Office 365 password expires today. Click 'Keep Same Password' to re-authenticate your MFA session."
    },
    {
      id: "bec-ceo",
      category: "bec",
      title: "CEO Gift Card & Payroll Direct Deposit BEC Spoof",
      preset: "",
      from: "\"Daniel Mercer (CEO)\" <exec.desk.private88@gmail.com>",
      subject: "Quick task before my flight - confidential",
      redFlags: [
        "Display name spoofs company executive using a free @gmail.com inbox",
        "Requests secrecy ('in a meeting, do not call') to bypass verification",
        "Pushes irreversible Apple gift cards or urgent bank routing changes"
      ],
      snippet: "Are you at your desk? I need you to process an urgent vendor wire or grab 5 Apple gift cards right now."
    },
    {
      id: "dhl-customs",
      category: "delivery",
      title: "DHL / USPS Customs Clearance Fee Hold",
      preset: "",
      from: "\"DHL Express Delivery\" <track@dhl-customs-clearance.icu>",
      subject: "Parcel #DH884920 On Hold: Unpaid $2.99 Customs Duty",
      redFlags: [
        "Tiny $2.99 fee lures victims into typing full credit card + CVV + OTP",
        "Uses .icu domain unrelated to official dhl.com",
        "Generic tracking number with no recipient street address"
      ],
      snippet: "Your delivery attempt failed due to unpaid customs tax. Confirm your billing card within 12 hours."
    },
    {
      id: "crypto-punycode",
      category: "crypto",
      title: "Wallet KYC / Seed Phrase Drain (Punycode xn--)",
      preset: "",
      from: "\"Coinbase Compliance\" <kyc@xn--conbase-9za.com>",
      subject: "Mandatory Wallet Verification Required Before Freeze",
      redFlags: [
        "Uses Punycode (xn--) domain pretending to be coinbase.com",
        "Asks for 12-word or 24-word recovery seed phrase (legit firms never ask)",
        "DMARC alignment fails against coinbase.com"
      ],
      snippet: "Connect your self-custody wallet and enter your recovery phrase to complete mandatory regulatory verification."
    },
    {
      id: "docusign-html",
      category: "credential",
      title: "Fake DocuSign / Shared PDF HTML Attachment",
      preset: "",
      from: "\"DocuSign Document Service\" <docs@docuslgn-view.cfd>",
      subject: "Updated Purchase Agreement Ready for Signature",
      redFlags: [
        "Substitutes 'l' for 'i' in docuslgn-view.cfd",
        "Attaches an .html or .shtml file that renders a fake Microsoft login offline",
        "Lacks valid DKIM signature from docusign.net"
      ],
      snippet: "You have received a confidential contract to review. Open the attached document and sign in with your work email."
    },
    {
      id: "bank-vishing",
      category: "bec",
      title: "Bank Fraud Alert + Fake Toll-Free Callback (Hybrid Phishing)",
      preset: "",
      from: "\"Chase Fraud Prevention\" <alerts@chase-alert-desk.buzz>",
      subject: "Did you authorize a $1,480 Zelle transfer?",
      redFlags: [
        "Includes no links to evade link scanners, instead pushing a fake 1-800 callback number",
        "Sender domain uses .buzz instead of chase.com",
        "Caller asks victim to read back real SMS 2FA codes"
      ],
      snippet: "If you did not authorize $1,480.00, call our fraud hotline immediately and confirm your one-time passcode."
    }
  ];

  function initExamplesLab() {
    var root = document.getElementById("examplesLabApp");
    if (!root) return;

    var catFilter = document.getElementById("elCategoryFilter");
    var searchIn = document.getElementById("elSearchInput");
    var grid = document.getElementById("elExamplesGrid");
    var inspector = document.getElementById("elInspectorPanel");

    function showInspector(item) {
      if (!inspector) return;
      clearNode(inspector);
      inspector.appendChild(el("h3", "", "Forensic Breakdown: " + item.title));
      inspector.appendChild(el("p", "finding-detail", "From: " + item.from + " | Subject: " + item.subject));
      inspector.appendChild(el("pre", "code-box", item.snippet));
      var ul = el("div", "finding-list");
      ul.style.marginTop = "10px";
      for (var i = 0; i < item.redFlags.length; i++) {
        var row = el("div", "finding-item sev-err");
        row.appendChild(el("div", "finding-head", "Red Flag #" + (i + 1)));
        row.appendChild(el("div", "finding-detail", item.redFlags[i]));
        ul.appendChild(row);
      }
      inspector.appendChild(ul);
    }

    function renderGrid() {
      if (!grid) return;
      clearNode(grid);
      var cat = catFilter ? catFilter.value : "all";
      var q = searchIn ? searchIn.value.trim().toLowerCase() : "";

      var matched = SCAM_EXAMPLES.filter(function (item) {
        if (cat !== "all" && item.category !== cat) return false;
        if (!q) return true;
        var hay = (item.title + " " + item.from + " " + item.subject + " " + item.snippet + " " + item.redFlags.join(" ")).toLowerCase();
        return hay.indexOf(q) !== -1;
      });

      if (matched.length === 0) {
        grid.appendChild(el("p", "finding-detail", "No scam templates matched your filter. Try 'All Categories' or clear search."));
        return;
      }

      for (var i = 0; i < matched.length; i++) {
        (function (ex) {
          var card = el("div", "example-card");
          card.appendChild(el("span", "badge badge-err", ex.category.toUpperCase()));
          card.appendChild(el("h3", "", ex.title));
          card.appendChild(el("div", "finding-detail", "From: " + ex.from));
          card.appendChild(el("div", "finding-detail", "Subject: " + ex.subject));

          var actions = el("div", "action-row");
          var btnInspect = el("button", "btn btn-primary", "Inspect Red Flags");
          btnInspect.type = "button";
          btnInspect.addEventListener("click", function () {
            showInspector(ex);
            if (inspector && inspector.scrollIntoView) {
              inspector.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
          });
          actions.appendChild(btnInspect);

          if (ex.preset) {
            var linkMain = el("a", "btn btn-secondary", "Run Live Test");
            linkMain.href = "/?preset=" + encodeURIComponent(ex.preset);
            actions.appendChild(linkMain);
          }

          card.appendChild(actions);
          grid.appendChild(card);
        })(matched[i]);
      }
    }

    if (catFilter) catFilter.addEventListener("change", renderGrid);
    if (searchIn) searchIn.addEventListener("input", renderGrid);
    renderGrid();
    showInspector(SCAM_EXAMPLES[0]);
  }

  // =========================================================================
  // 6. Spam Score & Trigger Phrase Checker (#spamScoreApp)
  // =========================================================================
  function initSpamChecker() {
    var root = document.getElementById("spamScoreApp");
    if (!root) return;

    var inSubject = document.getElementById("ssSubjectInput");
    var inBody = document.getElementById("ssBodyInput");
    var analyzeBtn = document.getElementById("ssAnalyzeBtn");
    var sampleBtn = document.getElementById("ssSampleBtn");
    var clearBtn = document.getElementById("ssClearBtn");
    var copyBtn = document.getElementById("ssCopyBtn");

    var orbEl = document.getElementById("ssVerdictOrb");
    var titleEl = document.getElementById("ssVerdictTitle");
    var detailEl = document.getElementById("ssVerdictDetail");
    var scoreValEl = document.getElementById("ssScoreVal");
    var findingsList = document.getElementById("ssFindingsList");

    var lastReport = "";

    var SPAM_RULES = [
      { re: /\b(act now|urgent|limited time|expires today|last chance|don't miss|final notice)\b/gi, pts: 1.4, label: "High-Pressure Urgency Words" },
      { re: /\b(100% free|guaranteed|risk[- ]free|winner|congratulations|claim your prize|no cost)\b/gi, pts: 1.6, label: "Promotional / Prize Bait Phrases" },
      { re: /\b(earn \$|make money|extra income|passive income|wire transfer|crypto airdrop|double your)\b/gi, pts: 1.8, label: "Financial / Crypto Spam Triggers" },
      { re: /\b(click here|click below|verify now|confirm password|update billing)\b/gi, pts: 1.3, label: "Aggressive Call-to-Action Bait" },
      { re: /\b(viagra|cialis|weight loss|miracle cure)\b/gi, pts: 2.5, label: "Restricted Pharma / Miracle Claims" }
    ];

    function runSpamCheck() {
      var subj = inSubject ? inSubject.value : "";
      var body = inBody ? inBody.value : "";
      var combined = (subj + "\n" + body).trim();

      if (!combined) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = "Paste Email Subject & Copy to Audit Spam Score";
        if (detailEl) detailEl.textContent = "Evaluates SpamAssassin-style trigger density, ALL-CAPS ratio, punctuation spikes, and link balance locally.";
        if (scoreValEl) scoreValEl.textContent = "0.0 / 10";
        if (findingsList) clearNode(findingsList);
        lastReport = "";
        return;
      }

      var points = 0;
      var findings = [];

      for (var i = 0; i < SPAM_RULES.length; i++) {
        var r = SPAM_RULES[i];
        var matches = combined.match(r.re);
        if (matches && matches.length) {
          var add = Math.min(3.0, r.pts * (1 + (matches.length - 1) * 0.35));
          points += add;
          findings.push({
            sev: "warn",
            title: r.label + " (+" + add.toFixed(1) + ")",
            detail: "Matched " + matches.length + " occurrence(s): \"" + Array.from(new Set(matches.slice(0, 4))).join("\", \"") + "\""
          });
        }
      }

      // ALL-CAPS ratio check
      var letters = combined.replace(/[^a-zA-Z]/g, "");
      var caps = combined.replace(/[^A-Z]/g, "");
      if (letters.length >= 20 && (caps.length / letters.length) > 0.35) {
        points += 1.6;
        findings.push({
          sev: "warn",
          title: "Excessive ALL-CAPS Ratio (+1.6)",
          detail: Math.round((caps.length / letters.length) * 100) + "% uppercase characters often triggers junk-folder filters."
        });
      }

      // Exclamation / currency spam
      if (/[!]{2,}|\${2,}/.test(combined)) {
        points += 1.2;
        findings.push({
          sev: "warn",
          title: "Repeated Punctuation or Currency Symbols (+1.2)",
          detail: "Detected multiple consecutive '!' or '$' symbols."
        });
      }

      // Link density vs word count
      var links = F.extractLinks(body);
      var words = combined.split(/\s+/).filter(Boolean).length;
      if (links.length >= 3 && words < 60) {
        points += 1.5;
        findings.push({
          sev: "warn",
          title: "High Link-to-Text Density (+1.5)",
          detail: links.length + " links inside a short " + words + "-word message increases spam filtering risk."
        });
      }

      // HTML obfuscation / zero-width chars
      if (/display\s*:\s*none|visibility\s*:\s*hidden|[\u200B-\u200D\uFEFF]/i.test(body)) {
        points += 2.2;
        findings.push({
          sev: "err",
          title: "Hidden Text or Zero-Width Obfuscation (+2.2)",
          detail: "Contains hidden CSS styling or zero-width characters commonly used to evade keyword filters."
        });
      }

      // Marketing unsubscribe check
      if (words > 45 && links.length >= 2 && !/\b(unsubscribe|opt[- ]out|manage preferences)\b/i.test(body)) {
        points += 0.9;
        findings.push({
          sev: "info",
          title: "No Unsubscribe / Opt-Out Footer Detected (+0.9)",
          detail: "Bulk commercial messages without a clear opt-out link score higher on promotional spam filters."
        });
      }

      if (findings.length === 0) {
        findings.push({
          sev: "ok",
          title: "Clean Copy & Balanced Formatting",
          detail: "No high-weight spam trigger phrases, ALL-CAPS shouting, or hidden HTML patterns detected."
        });
      }

      var finalScore = Math.min(10, Math.round(points * 10) / 10);
      var state = finalScore >= 5.0 ? "err" : (finalScore >= 2.5 ? "warn" : "ok");

      if (orbEl) orbEl.className = "status-orb " + state;
      if (scoreValEl) scoreValEl.textContent = finalScore.toFixed(1) + " / 10";
      if (titleEl) {
        titleEl.textContent = state === "err"
          ? "High Spam Risk (Likely Junk / Blocked)"
          : (state === "warn" ? "Moderate Trigger Risk (Promotions / Caution)" : "Inbox Ready (Low Spam Trigger Score)");
      }
      if (detailEl) {
        detailEl.textContent = "Scanned " + words + " words and " + links.length + " extracted links locally.";
      }

      if (findingsList) {
        clearNode(findingsList);
        for (var f = 0; f < findings.length; f++) {
          var box = el("div", "finding-item sev-" + findings[f].sev);
          box.appendChild(el("div", "finding-head", findings[f].title));
          box.appendChild(el("div", "finding-detail", findings[f].detail));
          findingsList.appendChild(box);
        }
      }

      lastReport = [
        "=== Email Spam Score Audit ===",
        "Spam Score: " + finalScore.toFixed(1) + " / 10",
        "Verdict: " + (titleEl ? titleEl.textContent : ""),
        "Findings: " + findings.map(function (x) { return x.title; }).join("; ")
      ].join("\n");
    }

    if (analyzeBtn) analyzeBtn.addEventListener("click", runSpamCheck);
    if (sampleBtn) sampleBtn.addEventListener("click", function () {
      if (inSubject) inSubject.value = "URGENT!! 100% FREE CRYPTO AIRDROP - ACT NOW!!!";
      if (inBody) inBody.value = "CONGRATULATIONS WINNER!! Click here to claim your guaranteed $5,000 bonus before it expires today: https://bit.ly/claim-now https://example.xyz/bonus https://example.top/go";
      runSpamCheck();
    });
    if (clearBtn) clearBtn.addEventListener("click", function () {
      if (inSubject) inSubject.value = "";
      if (inBody) inBody.value = "";
      runSpamCheck();
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      if (lastReport && window.emailCopyText) window.emailCopyText(lastReport, copyBtn);
    });
    runSpamCheck();
  }

  // =========================================================================
  // 7. Contact Feedback Form (#contactFeedbackForm)
  // =========================================================================
  function initContactForm() {
    var form = document.getElementById("contactFeedbackForm");
    if (!form) return;

    var inName = document.getElementById("cfName");
    var inEmail = document.getElementById("cfEmail");
    var inTopic = document.getElementById("cfTopic");
    var inMsg = document.getElementById("cfMessage");
    var statusMsg = document.getElementById("cfStatusMsg");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = inName ? inName.value.trim() : "";
      var email = inEmail ? inEmail.value.trim() : "";
      var topic = inTopic ? inTopic.value : "Feedback";
      var msg = inMsg ? inMsg.value.trim() : "";

      if (!msg) {
        if (statusMsg) statusMsg.textContent = "Please enter a brief message before sending.";
        return;
      }

      var subject = "[IsThisEmailFake] " + topic + (name ? " - " + name : "");
      var body = "Name: " + (name || "Anonymous") + "\nReply Email: " + (email || "Not provided") + "\nTopic: " + topic + "\n\nMessage:\n" + msg;
      var mailto = "mailto:kpimple234+email@gmail.com?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

      if (statusMsg) {
        clearNode(statusMsg);
        statusMsg.appendChild(document.createTextNode("Message validated locally for kpimple234+email@gmail.com. "));
        var link = el("a", "", "Open in Email App");
        link.href = mailto;
        statusMsg.appendChild(link);
      }
    });
  }

  function initAllModes() {
    initHeaderAnalyzer();
    initLinkChecker();
    initSpfDmarcLookup();
    initDisposableChecker();
    initExamplesLab();
    initSpamChecker();
    initContactForm();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAllModes);
  } else {
    initAllModes();
  }
})();
