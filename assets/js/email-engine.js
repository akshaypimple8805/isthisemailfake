(function () {
  "use strict";

  var FREE_WEBMAIL_DOMAINS = {
    "gmail.com": 1, "googlemail.com": 1, "yahoo.com": 1, "ymail.com": 1,
    "outlook.com": 1, "hotmail.com": 1, "live.com": 1, "msn.com": 1,
    "icloud.com": 1, "me.com": 1, "aol.com": 1, "proton.me": 1,
    "protonmail.com": 1, "zoho.com": 1, "mail.com": 1, "gmx.com": 1,
    "yandex.com": 1, "yandex.ru": 1, "mail.ru": 1, "inbox.ru": 1,
    "fastmail.com": 1, "tutanota.com": 1, "tuta.io": 1, "qq.com": 1
  };

  var BRAND_OFFICIAL_DOMAINS = {
    "paypal": ["paypal.com", "paypal.me"],
    "google": ["google.com", "accounts.google.com", "youtube.com", "gmail.com"],
    "apple": ["apple.com", "icloud.com", "itunes.com"],
    "microsoft": ["microsoft.com", "office.com", "live.com", "outlook.com"],
    "amazon": ["amazon.com", "amazon.co.uk", "amazon.in", "amazon.de", "aws.amazon.com"],
    "netflix": ["netflix.com"],
    "dhl": ["dhl.com", "dhl.de"],
    "fedex": ["fedex.com"],
    "usps": ["usps.com"],
    "ups": ["ups.com"],
    "chase": ["chase.com", "jpmorgan.com"],
    "bank of america": ["bankofamerica.com"],
    "wells fargo": ["wellsfargo.com"],
    "coinbase": ["coinbase.com"],
    "binance": ["binance.com"],
    "stripe": ["stripe.com"],
    "docusign": ["docusign.com", "docusign.net"],
    "adobe": ["adobe.com"],
    "meta": ["meta.com", "facebook.com", "fb.com", "instagram.com", "whatsapp.com"],
    "facebook": ["facebook.com", "fb.com", "meta.com"],
    "instagram": ["instagram.com", "meta.com"],
    "whatsapp": ["whatsapp.com", "meta.com"],
    "github": ["github.com"],
    "cloudflare": ["cloudflare.com"],
    "irs": ["irs.gov"]
  };

  var PROTECTED_DOMAINS = [
    "paypal.com", "google.com", "apple.com", "microsoft.com", "amazon.com",
    "netflix.com", "chase.com", "bankofamerica.com", "wellsfargo.com",
    "dhl.com", "fedex.com", "usps.com", "ups.com", "coinbase.com",
    "binance.com", "stripe.com", "docusign.com", "adobe.com", "facebook.com",
    "instagram.com", "whatsapp.com", "github.com", "cloudflare.com", "linkedin.com"
  ];

  var SHORTENER_DOMAINS = {
    "bit.ly": 1, "tinyurl.com": 1, "t.co": 1, "goo.gl": 1, "ow.ly": 1,
    "is.gd": 1, "cutt.ly": 1, "rb.gy": 1, "rebrand.ly": 1, "tiny.cc": 1,
    "shorturl.at": 1, "bl.ink": 1, "t.ly": 1, "s.id": 1, "v.gd": 1
  };

  var SUSPICIOUS_TLDS = {
    "xyz": 1, "top": 1, "click": 1, "tk": 1, "ml": 1, "ga": 1, "cf": 1,
    "gq": 1, "buzz": 1, "icu": 1, "rest": 1, "cfd": 1, "sbs": 1, "zip": 1,
    "mov": 1, "loan": 1, "work": 1, "support": 1, "cam": 1, "monster": 1
  };

  var CYRILLIC_GREEK_CONFUSABLES = /[\u0400-\u04FF\u0370-\u03FF\u200B-\u200D\uFEFF]/;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function normalizeDomain(d) {
    return String(d || "").trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  }

  function getRegistrableDomain(domain) {
    var d = normalizeDomain(domain);
    var parts = d.split(".").filter(Boolean);
    if (parts.length <= 2) return d;
    var twoPartSuffixes = {
      "co.uk": 1, "org.uk": 1, "gov.uk": 1, "ac.uk": 1,
      "com.au": 1, "net.au": 1, "co.in": 1, "co.jp": 1,
      "com.br": 1, "com.mx": 1, "co.za": 1, "com.sg": 1
    };
    var tail2 = parts.slice(-2).join(".");
    if (twoPartSuffixes[tail2] && parts.length >= 3) {
      return parts.slice(-3).join(".");
    }
    return parts.slice(-2).join(".");
  }

  function levenshtein(a, b) {
    var m = a.length;
    var n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    var dp = new Array(n + 1);
    var i, j, prev, tmp;
    for (j = 0; j <= n; j++) dp[j] = j;
    for (i = 1; i <= m; i++) {
      prev = i - 1;
      dp[0] = i;
      for (j = 1; j <= n; j++) {
        tmp = dp[j];
        if (a.charAt(i - 1) === b.charAt(j - 1)) {
          dp[j] = prev;
        } else {
          dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
        }
        prev = tmp;
      }
    }
    return dp[n];
  }

  function normalizeHomoglyphsAscii(s) {
    return String(s || "").toLowerCase()
      .replace(/0/g, "o")
      .replace(/1/g, "l")
      .replace(/rn/g, "m")
      .replace(/vv/g, "w")
      .replace(/3/g, "e")
      .replace(/5/g, "s");
  }

  function extractEmailAddress(raw) {
    var s = String(raw || "").trim();
    if (!s) return { displayName: "", email: "", local: "", domain: "" };
    var angle = s.match(/^(.*?)<\s*([^<>\s]+@[^<>\s]+)\s*>/);
    var displayName = "";
    var email = "";
    if (angle) {
      displayName = angle[1].replace(/^[\s"']+|[\s"']+$/g, "");
      email = angle[2].trim().toLowerCase();
    } else {
      var plain = s.match(/([^\s<>"']+@[^\s<>"']+)/);
      if (plain) {
        email = plain[1].trim().toLowerCase();
        displayName = s.replace(plain[0], "").replace(/^[\s"']+|[\s"']+$/g, "");
      }
    }
    var parts = email.split("@");
    var local = parts[0] || "";
    var domain = normalizeDomain(parts[1] || "");
    return { displayName: displayName, email: email, local: local, domain: domain };
  }

  function decodeQuotedPrintableLite(str) {
    return String(str || "")
      .replace(/=\r?\n/g, "")
      .replace(/=3D/gi, "=")
      .replace(/=20/gi, " ")
      .replace(/=3A/gi, ":")
      .replace(/=2F/gi, "/")
      .replace(/=3F/gi, "?")
      .replace(/=26/gi, "&");
  }

  function parseRawEmail(rawText) {
    var text = String(rawText || "");
    var splitMatch = text.match(/\r?\n\r?\n/);
    var headerBlock = splitMatch ? text.slice(0, splitMatch.index) : text;
    var bodyBlock = splitMatch ? text.slice(splitMatch.index + splitMatch[0].length) : "";

    var looksLikeHeaders = /^(from|received|return-path|authentication-results|subject|to|dkim-signature|message-id):/im.test(headerBlock);
    if (!looksLikeHeaders) {
      return {
        headers: {},
        headerList: [],
        receivedHops: [],
        from: { displayName: "", email: "", local: "", domain: "" },
        replyTo: { displayName: "", email: "", local: "", domain: "" },
        returnPath: { displayName: "", email: "", local: "", domain: "" },
        subject: "",
        messageId: "",
        authResults: "",
        receivedSpf: "",
        dkimDomains: [],
        body: text,
        links: extractLinks(text)
      };
    }

    var unfolded = headerBlock.replace(/\r?\n([ \t]+)/g, " ");
    var lines = unfolded.split(/\r?\n/);
    var headers = {};
    var headerList = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var idx = line.indexOf(":");
      if (idx > 0) {
        var k = line.slice(0, idx).trim();
        var kl = k.toLowerCase();
        var v = line.slice(idx + 1).trim();
        headerList.push({ name: k, value: v });
        if (!headers[kl]) headers[kl] = [];
        headers[kl].push(v);
      }
    }

    var receivedHops = (headers["received"] || []).map(function (val, idx) {
      var fromM = val.match(/\bfrom\s+([^\s(]+(?:\s*\([^)]*\))?)/i);
      var byM = val.match(/\bby\s+([^\s(;]+)/i);
      var ipM = val.match(/\[(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]+)\]/i);
      var dateM = val.match(/;\s*(.+)$/);
      return {
        hop: idx + 1,
        raw: val,
        fromHost: fromM ? fromM[1].trim() : "",
        byHost: byM ? byM[1].trim() : "",
        ip: ipM ? ipM[1] : "",
        timestamp: dateM ? dateM[1].trim() : ""
      };
    });

    var dkimDomains = [];
    var dkimHeaders = headers["dkim-signature"] || [];
    for (var d = 0; d < dkimHeaders.length; d++) {
      var dm = dkimHeaders[d].match(/\bd=([^;\s]+)/i);
      if (dm) dkimDomains.push(normalizeDomain(dm[1]));
    }

    var decodedBody = decodeQuotedPrintableLite(bodyBlock);

    return {
      headers: headers,
      headerList: headerList,
      receivedHops: receivedHops,
      from: extractEmailAddress((headers["from"] || [])[0] || ""),
      replyTo: extractEmailAddress((headers["reply-to"] || [])[0] || ""),
      returnPath: extractEmailAddress((headers["return-path"] || [])[0] || ""),
      subject: (headers["subject"] || [])[0] || "",
      messageId: (headers["message-id"] || [])[0] || "",
      authResults: (headers["authentication-results"] || []).join(" | "),
      receivedSpf: (headers["received-spf"] || []).join(" | "),
      dkimDomains: dkimDomains,
      body: decodedBody,
      links: extractLinks(decodedBody)
    };
  }

  function inspectUrl(rawHref, anchorText) {
    var href = String(rawHref || "").trim();
    var anchor = String(anchorText || "").trim();
    var flags = [];
    var severity = "ok";
    var score = 0;

    if (/^(javascript|data|vbscript):/i.test(href)) {
      return {
        href: href,
        anchor: anchor,
        host: "",
        registrable: "",
        flags: ["Executable URI scheme (" + href.split(":")[0] + ":)"],
        severity: "err",
        score: 45
      };
    }

    var normalizedHref = /^https?:\/\//i.test(href) ? href : "http://" + href;
    var parsed = null;
    try {
      parsed = new URL(normalizedHref);
    } catch (_) {
      return {
        href: href,
        anchor: anchor,
        host: "",
        registrable: "",
        flags: ["Malformed URL syntax"],
        severity: "warn",
        score: 18
      };
    }

    var host = normalizeDomain(parsed.hostname);
    var registrable = getRegistrableDomain(host);
    var tld = host.split(".").pop() || "";

    if (parsed.protocol === "http:") {
      flags.push("Unencrypted HTTP (no TLS)");
      score += 12;
    }

    if (parsed.username || /@/.test(href.split("/")[2] || "")) {
      flags.push("Uses '@' userinfo credential-masking trick");
      score += 34;
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || /^0x[0-9a-f]+/i.test(host)) {
      flags.push("Raw IP address host instead of domain name");
      score += 35;
    }

    if (host.indexOf("xn--") !== -1) {
      flags.push("Punycode IDN domain (xn--) potential homograph");
      score += 30;
    }

    if (CYRILLIC_GREEK_CONFUSABLES.test(href)) {
      flags.push("Non-ASCII homograph or zero-width characters in URL");
      score += 38;
    }

    if (SHORTENER_DOMAINS[registrable] || SHORTENER_DOMAINS[host]) {
      flags.push("URL shortener hides final destination");
      score += 20;
    }

    if (SUSPICIOUS_TLDS[tld]) {
      flags.push("High-abuse TLD (." + tld + ")");
      score += 16;
    }

    var subDepth = host.split(".").length;
    if (subDepth >= 5) {
      flags.push("Deep subdomain nesting (" + subDepth + " labels)");
      score += 15;
    }

    var pathAndQuery = (parsed.pathname + parsed.search).toLowerCase();
    if (/(\/login|\/signin|\/verify|\/suspend|\/webscr|\/wallet|\/otp|\/reset-password|\/update-billing|\/auth\/)/.test(pathAndQuery)) {
      flags.push("Credential or billing-harvesting path keyword");
      score += 16;
    }

    if (/([?&](url|redirect|redirect_uri|next|target|dest|return|u)=https?)/i.test(parsed.search)) {
      flags.push("Contains open-redirect parameter");
      score += 14;
    }

    // Check ASCII lookalike against protected brands
    var hostNorm = normalizeHomoglyphsAscii(registrable);
    for (var i = 0; i < PROTECTED_DOMAINS.length; i++) {
      var brandDom = PROTECTED_DOMAINS[i];
      if (registrable !== brandDom && hostNorm === brandDom) {
        flags.push("Visual lookalike of " + brandDom);
        score += 38;
        break;
      }
      var bBase = brandDom.split(".")[0];
      var rBase = registrable.split(".")[0];
      if (registrable !== brandDom && rBase.indexOf(bBase) === -1 && levenshtein(rBase, bBase) === 1 && bBase.length >= 5) {
        flags.push("Single-character typosquat of " + brandDom);
        score += 30;
        break;
      }
      if (registrable !== brandDom && (host.indexOf(bBase + "-") !== -1 || host.indexOf("-" + bBase) !== -1)) {
        flags.push("Brand-hyphen lure domain imitating " + brandDom);
        score += 26;
        break;
      }
    }

    // Check Anchor text vs href domain mismatch
    if (anchor) {
      var anchorDomainMatch = anchor.match(/(?:https?:\/\/)?([a-z0-9.-]+\.[a-z]{2,24})/i);
      if (anchorDomainMatch) {
        var anchorReg = getRegistrableDomain(anchorDomainMatch[1]);
        if (anchorReg && registrable && anchorReg !== registrable) {
          flags.push("Anchor text shows '" + anchorReg + "' but link points to '" + registrable + "'");
          score += 40;
        }
      }
    }

    if (score >= 30) severity = "err";
    else if (score >= 12) severity = "warn";

    return {
      href: href,
      anchor: anchor,
      host: host,
      registrable: registrable,
      flags: flags,
      severity: severity,
      score: score
    };
  }

  function extractLinks(bodyText) {
    var text = String(bodyText || "");
    var found = [];
    var seen = {};

    // HTML anchor tags
    var anchorRe = /<a\b[^>]*href\s*=\s*["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/a>/gi;
    var m;
    while ((m = anchorRe.exec(text)) !== null) {
      var href = m[1].trim();
      var anchor = m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      var key = href + "||" + anchor;
      if (!seen[key]) {
        seen[key] = 1;
        found.push(inspectUrl(href, anchor));
      }
    }

    // Raw URLs not already captured
    var urlRe = /\bhttps?:\/\/[^\s<>"')\]]+/gi;
    while ((m = urlRe.exec(text)) !== null) {
      var rawUrl = m[0].replace(/[.,;:!?]+$/, "");
      var exists = found.some(function (item) { return item.href === rawUrl; });
      if (!exists) {
        found.push(inspectUrl(rawUrl, ""));
      }
    }

    return found.slice(0, 25);
  }

  function analyzeIdentity(fromObj, replyToObj, returnPathObj, extraDisplayName) {
    var display = (extraDisplayName || fromObj.displayName || "").trim();
    var fromDomain = normalizeDomain(fromObj.domain);
    var fromReg = getRegistrableDomain(fromDomain);
    var replyDomain = normalizeDomain(replyToObj && replyToObj.domain);
    var replyReg = getRegistrableDomain(replyDomain);
    var returnDomain = normalizeDomain(returnPathObj && returnPathObj.domain);
    var returnReg = getRegistrableDomain(returnDomain);

    var findings = [];
    var score = 0;

    if (!fromObj.email && !fromDomain) {
      findings.push({
        sev: "info",
        title: "No Sender Address Provided",
        detail: "Enter a From email or paste raw headers to verify domain alignment and spoof signals."
      });
      return { findings: findings, score: 0, status: "Missing" };
    }

    // Display name contains a different email address
    var displayEmail = display.match(/([^\s<>"]+@[^\s<>"]+\.[a-z]{2,})/i);
    if (displayEmail) {
      var embedded = extractEmailAddress(displayEmail[1]);
      if (embedded.domain && fromDomain && embedded.domain !== fromDomain) {
        score += 36;
        findings.push({
          sev: "err",
          title: "Display Name Spoofs Another Email Address",
          detail: "Display name embeds '" + embedded.email + "' while actual sender is '" + fromObj.email + "'."
        });
      }
    }

    // Brand impersonation check
    var dispLower = display.toLowerCase();
    var brandKeys = Object.keys(BRAND_OFFICIAL_DOMAINS);
    for (var b = 0; b < brandKeys.length; b++) {
      var brand = brandKeys[b];
      if (dispLower.indexOf(brand) !== -1) {
        var allowed = BRAND_OFFICIAL_DOMAINS[brand];
        var isAllowed = allowed.some(function (ad) {
          return fromDomain === ad || fromDomain.endsWith("." + ad) || fromReg === ad;
        });
        if (!isAllowed) {
          if (FREE_WEBMAIL_DOMAINS[fromReg]) {
            score += 40;
            findings.push({
              sev: "err",
              title: "Brand Impersonation via Free Webmail",
              detail: "Display name claims '" + brand + "' but sends from free provider '@" + fromDomain + "'."
            });
          } else {
            score += 34;
            findings.push({
              sev: "err",
              title: "Display Name vs Sender Domain Mismatch",
              detail: "Display name references '" + brand + "' but domain '" + fromDomain + "' is not an official " + brand + " domain."
            });
          }
        }
        break;
      }
    }

    // Punycode & Homograph checks
    if (fromDomain.indexOf("xn--") !== -1) {
      score += 32;
      findings.push({
        sev: "err",
        title: "Punycode (IDN) Sender Domain",
        detail: "Domain '" + fromDomain + "' uses xn-- encoding, often abused for internationalized lookalike spoofing."
      });
    }
    if (CYRILLIC_GREEK_CONFUSABLES.test(fromObj.email || display)) {
      score += 38;
      findings.push({
        sev: "err",
        title: "Mixed-Script Homograph Characters Detected",
        detail: "Sender header contains Cyrillic, Greek, or zero-width lookalike characters."
      });
    }

    // ASCII typosquat / lookalike check on fromReg
    var normFrom = normalizeHomoglyphsAscii(fromReg);
    for (var i = 0; i < PROTECTED_DOMAINS.length; i++) {
      var pDom = PROTECTED_DOMAINS[i];
      if (fromReg && fromReg !== pDom) {
        var pBase = pDom.split(".")[0];
        var fBase = fromReg.split(".")[0];
        if (normFrom === pDom) {
          score += 40;
          findings.push({
            sev: "err",
            title: "Lookalike Domain Spoof (" + pDom + ")",
            detail: "Sender domain '" + fromReg + "' visually mimics '" + pDom + "' using character substitution (e.g. 1/l, 0/o, rn/m)."
          });
          break;
        }
        if (fromReg.indexOf(pBase) !== -1 || levenshtein(fBase, pBase) === 1 && pBase.length >= 5) {
          score += 28;
          findings.push({
            sev: "err",
            title: "Suspicious Lookalike Sender Domain",
            detail: "Sender domain '" + fromReg + "' closely resembles protected brand domain '" + pDom + "'."
          });
          break;
        }
      }
    }

    // Reply-To mismatch
    if (replyReg && fromReg && replyReg !== fromReg) {
      var replyFree = FREE_WEBMAIL_DOMAINS[replyReg];
      score += replyFree ? 26 : 14;
      findings.push({
        sev: replyFree ? "err" : "warn",
        title: "Reply-To Domain Mismatch",
        detail: "Replies route to '@" + replyDomain + "' instead of sender '@" + fromDomain + "'."
      });
    }

    // Return-Path mismatch
    if (returnReg && fromReg && returnReg !== fromReg) {
      findings.push({
        sev: "info",
        title: "Return-Path Differs from From Domain",
        detail: "Envelope Return-Path is '@" + returnDomain + "' (common for third-party ESPs, but requires valid SPF/DKIM alignment)."
      });
    }

    var tld = fromDomain.split(".").pop() || "";
    if (SUSPICIOUS_TLDS[tld]) {
      score += 15;
      findings.push({
        sev: "warn",
        title: "High-Abuse Sender TLD (." + tld + ")",
        detail: "Sender domain ends in ." + tld + ", which sees elevated disposable and phishing abuse."
      });
    }

    if (findings.length === 0) {
      findings.push({
        sev: "ok",
        title: "No Identity or Homograph Spoof Detected",
        detail: "Display name, sender domain '" + fromDomain + "', and Reply-To show no obvious impersonation markers."
      });
    }

    var status = score >= 28 ? "Spoof Risk" : (score >= 12 ? "Caution" : "Aligned");
    return { findings: findings, score: score, status: status };
  }

  function parseAuthResults(authHeader, spfHeader, dkimDomains, fromDomain) {
    var auth = String(authHeader || "").toLowerCase();
    var spfRaw = String(spfHeader || "").toLowerCase();
    var spf = "none";
    var dkim = "none";
    var dmarc = "none";

    var mSpf = auth.match(/\bspf=([a-z]+)/) || spfRaw.match(/^(pass|fail|softfail|neutral|none|temperror|permerror)/);
    if (mSpf) spf = mSpf[1];

    var mDkim = auth.match(/\bdkim=([a-z]+)/);
    if (mDkim) dkim = mDkim[1];

    var mDmarc = auth.match(/\bdmarc=([a-z]+)/);
    if (mDmarc) dmarc = mDmarc[1];

    var findings = [];
    var score = 0;

    if (!auth && !spfRaw && (!dkimDomains || dkimDomains.length === 0)) {
      findings.push({
        sev: "info",
        title: "No Authentication-Results Header Present",
        detail: "Quick check or partial headers lack SPF/DKIM/DMARC verification stamps. Live 1.1.1.1 DoH DNS policies are checked below."
      });
      return { spf: "unverified", dkim: "unverified", dmarc: "unverified", findings: findings, score: 0 };
    }

    if (spf === "fail" || spf === "softfail") {
      score += spf === "fail" ? 26 : 16;
      findings.push({
        sev: "err",
        title: "SPF Check Failed (" + spf + ")",
        detail: "Sending server IP is not authorized by the sender domain's SPF policy."
      });
    } else if (spf === "pass") {
      score -= 4;
      findings.push({
        sev: "ok",
        title: "SPF Passed",
        detail: "Originating server is authorized in SPF."
      });
    }

    if (dkim === "fail") {
      score += 24;
      findings.push({
        sev: "err",
        title: "DKIM Signature Failed",
        detail: "Cryptographic message signature did not verify or headers/body were altered."
      });
    } else if (dkim === "pass") {
      score -= 4;
      findings.push({
        sev: "ok",
        title: "DKIM Signature Passed",
        detail: "Cryptographic DKIM signature verified intact."
      });
    }

    if (dmarc === "fail") {
      score += 28;
      findings.push({
        sev: "err",
        title: "DMARC Alignment Failed",
        detail: "Neither SPF nor DKIM aligned with the visible From domain."
      });
    } else if (dmarc === "pass") {
      score -= 5;
      findings.push({
        sev: "ok",
        title: "DMARC Alignment Passed",
        detail: "From domain aligned cleanly with SPF/DKIM."
      });
    }

    if (fromDomain && dkimDomains && dkimDomains.length > 0) {
      var fromReg = getRegistrableDomain(fromDomain);
      var aligned = dkimDomains.some(function (dd) { return getRegistrableDomain(dd) === fromReg; });
      if (!aligned) {
        score += 14;
        findings.push({
          sev: "warn",
          title: "DKIM Signer Domain Mismatch",
          detail: "DKIM signed by '" + dkimDomains.join(", ") + "' rather than '" + fromReg + "'."
        });
      }
    }

    return { spf: spf, dkim: dkim, dmarc: dmarc, findings: findings, score: score };
  }

  function scanPhrases(subject, body) {
    var combined = (String(subject || "") + "\n" + String(body || "")).toLowerCase();
    var triggers = [];
    var score = 0;

    var patterns = [
      { re: /\b(account\s+(?:suspended|limited|locked|restricted|disabled|terminated)|within\s+24\s+hours|immediate\s+action\s+required|final\s+warning)\b/g, cat: "Urgency / Account Lockout", pts: 18 },
      { re: /\b(verify\s+(?:your\s+)?(?:identity|account|wallet)|confirm\s+your\s+password|enter\s+(?:your\s+)?otp|one[- ]time\s+password|security\s+code|seed\s+phrase|recovery\s+phrase|cvv|social\s+security)\b/g, cat: "Credential / OTP Harvesting", pts: 22 },
      { re: /\b(terms\s+of\s+service\s+violation|copyright\s+infringement|policy\s+violation|dmca\s+strike|appeal\s+within)\b/g, cat: "Fake Policy / TOS Strike Lure", pts: 18 },
      { re: /\b(gift\s+card|apple\s+card|google\s+play\s+card|wire\s+transfer|bank\s+details\s+changed|invoice\s+overdue|usdt|bitcoin\s+wallet)\b/g, cat: "Payment / Gift-Card / BEC Lure", pts: 20 },
      { re: /\b(unusual\s+sign[- ]?in|unauthorized\s+login|unknown\s+device\s+detected|click\s+below\s+to\s+cancel)\b/g, cat: "Security Alert Bait", pts: 14 },
      { re: /\b(customs\s+fee|delivery\s+attempt\s+failed|redelivery\s+fee|parcel\s+on\s+hold)\b/g, cat: "Delivery Fee Lure", pts: 15 }
    ];

    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i];
      var match = combined.match(p.re);
      if (match && match.length > 0) {
        score += p.pts;
        triggers.push({
          category: p.cat,
          matches: Array.from(new Set(match.slice(0, 3)))
        });
      }
    }

    return { triggers: triggers, score: Math.min(45, score) };
  }

  function queryDoH(name, type) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4500) : null;
    var url = "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(name) + "&type=" + encodeURIComponent(type);
    return fetch(url, {
      headers: { "Accept": "application/dns-json" },
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        return data;
      })
      .catch(function (err) {
        if (timer) clearTimeout(timer);
        return { error: err && err.message ? err.message : "Network error" };
      });
  }

  function cleanTxt(str) {
    return String(str || "").replace(/^"+|"+$/g, "").replace(/"\s*"/g, "");
  }

  function inspectSenderDns(domain) {
    var d = normalizeDomain(domain);
    if (!d || d.indexOf(".") === -1) {
      return Promise.resolve({ skipped: true });
    }
    return Promise.all([
      queryDoH(d, "MX"),
      queryDoH(d, "TXT"),
      queryDoH("_dmarc." + d, "TXT")
    ]).then(function (res) {
      var mxRes = res[0];
      var txtRes = res[1];
      var dmarcRes = res[2];

      if (mxRes.error && txtRes.error && dmarcRes.error) {
        return { offline: true, error: mxRes.error };
      }

      var mxRecords = (mxRes.Answer || []).filter(function (a) { return a.type === 15; }).map(function (a) { return a.data; });
      var txtRecords = (txtRes.Answer || []).filter(function (a) { return a.type === 16; }).map(function (a) { return cleanTxt(a.data); });
      var spfRecords = txtRecords.filter(function (t) { return /^v=spf1\b/i.test(t); });
      var dmarcRecords = (dmarcRes.Answer || []).filter(function (a) { return a.type === 16; }).map(function (a) { return cleanTxt(a.data); })
        .filter(function (t) { return /^v=dmarc1\b/i.test(t); });

      return {
        domain: d,
        nxdomain: mxRes.Status === 3 && txtRes.Status === 3,
        mx: mxRecords,
        spf: spfRecords,
        dmarc: dmarcRecords,
        allTxt: txtRecords
      };
    });
  }

  window.EmailForensics = {
    el: el,
    clearNode: clearNode,
    normalizeDomain: normalizeDomain,
    getRegistrableDomain: getRegistrableDomain,
    extractEmailAddress: extractEmailAddress,
    parseRawEmail: parseRawEmail,
    inspectUrl: inspectUrl,
    extractLinks: extractLinks,
    analyzeIdentity: analyzeIdentity,
    parseAuthResults: parseAuthResults,
    scanPhrases: scanPhrases,
    queryDoH: queryDoH,
    inspectSenderDns: inspectSenderDns,
    FREE_WEBMAIL_DOMAINS: FREE_WEBMAIL_DOMAINS,
    SHORTENER_DOMAINS: SHORTENER_DOMAINS,
    SUSPICIOUS_TLDS: SUSPICIOUS_TLDS,
    CYRILLIC_GREEK_CONFUSABLES: CYRILLIC_GREEK_CONFUSABLES
  };

  // =========================================================================
  // Main Flagship Console (#emailConsole)
  // =========================================================================
  var PRESETS = {
    paypal: {
      mode: "quick",
      displayName: "PayPal Account Security",
      fromEmail: "service@paypa1-secure-billing.com",
      replyTo: "paypal-resolution-desk@gmail.com",
      subject: "URGENT: Your PayPal account is limited within 24 hours",
      body: "Dear Customer,\n\nWe detected an unauthorized login from an unknown device. Your PayPal account has been limited until you verify your identity and confirm your password.\n\nReview activity immediately:\n<a href=\"http://198.51.100.42/webscr/login?redirect=https://paypal.com\">https://www.paypal.com/myaccount/resolve</a>\n\nFailure to enter your security code within 24 hours will result in permanent suspension."
    },
    google: {
      mode: "raw",
      raw: [
        "Return-Path: <bounce-9482@goog1e-policy-desk.xyz>",
        "Authentication-Results: mx.example.net; spf=softfail smtp.mailfrom=goog1e-policy-desk.xyz; dkim=none; dmarc=fail (p=REJECT) header.from=goog1e-policy-desk.xyz",
        "Received: from mail-out.goog1e-policy-desk.xyz ([203.0.113.77]) by mx.example.net with ESMTPS; Fri, 11 Dec 2026 07:14:22 +0000",
        "From: \"Google Legal Compliance\" <notices@goog1e-policy-desk.xyz>",
        "Reply-To: compliance-appeal@proton.me",
        "Subject: Final Warning: Terms of Service Violation & Copyright Strike",
        "Message-ID: <948201.notice@goog1e-policy-desk.xyz>",
        "Content-Type: text/html; charset=UTF-8",
        "",
        "<p>Your Google account is scheduled for suspension within 24 hours due to a Terms of Service violation and copyright infringement notice.</p>",
        "<p>Submit your appeal and verify your OTP security code here: <a href=\"https://bit.ly/3xAppealVerify\">https://support.google.com/accounts/appeal</a></p>"
      ].join("\n")
    },
    legit: {
      mode: "raw",
      raw: [
        "Return-Path: <bounces+1492@github.com>",
        "Authentication-Results: mx.example.net; spf=pass (sender IP is 192.30.252.153) smtp.mailfrom=github.com; dkim=pass header.d=github.com; dmarc=pass (p=REJECT) header.from=github.com",
        "Received: from out-153.smtp.github.com ([192.30.252.153]) by mx.example.net with ESMTPS; Fri, 11 Dec 2026 06:50:10 +0000",
        "From: \"GitHub Billing\" <noreply@github.com>",
        "Reply-To: support@github.com",
        "Subject: [GitHub] Payment receipt for your monthly subscription",
        "Message-ID: <receipt-4412@github.com>",
        "DKIM-Signature: v=1; a=rsa-sha256; d=github.com; s=pf2023;",
        "Content-Type: text/plain; charset=UTF-8",
        "",
        "Thank you for your payment of $4.00 USD.",
        "You can view or download your PDF invoice anytime in your billing settings:",
        "https://github.com/settings/billing"
      ].join("\n")
    }
  };

  function initConsole() {
    var root = document.getElementById("emailConsole");
    if (!root) return;

    var quickBtn = document.getElementById("quickModeBtn");
    var rawBtn = document.getElementById("rawModeBtn");
    var quickPanel = document.getElementById("quickModePanel");
    var rawPanel = document.getElementById("rawModePanel");

    var inDisplay = document.getElementById("efDisplayName");
    var inFrom = document.getElementById("efFromEmail");
    var inReply = document.getElementById("efReplyTo");
    var inSubject = document.getElementById("efSubject");
    var inBody = document.getElementById("efBody");
    var inRaw = document.getElementById("efRawInput");

    var analyzeBtn = document.getElementById("efAnalyzeBtn");
    var clearBtn = document.getElementById("efClearBtn");
    var copyBtn = document.getElementById("efCopyReportBtn");

    var presetPaypal = document.getElementById("presetPaypalBtn");
    var presetGoogle = document.getElementById("presetGoogleBtn");
    var presetLegit = document.getElementById("presetLegitBtn");

    var orbEl = document.getElementById("efVerdictOrb");
    var titleEl = document.getElementById("efVerdictTitle");
    var detailEl = document.getElementById("efVerdictDetail");
    var scoreBarVal = document.getElementById("efRiskScoreVal");
    var scoreBarFill = document.getElementById("efRiskBarFill");

    var kpiScoreCard = document.getElementById("efKpiScoreCard");
    var kpiScoreVal = document.getElementById("efKpiScoreVal");
    var kpiScoreSub = document.getElementById("efKpiScoreSub");

    var kpiIdCard = document.getElementById("efKpiIdentityCard");
    var kpiIdVal = document.getElementById("efKpiIdentityVal");
    var kpiIdSub = document.getElementById("efKpiIdentitySub");

    var kpiAuthCard = document.getElementById("efKpiAuthCard");
    var kpiAuthVal = document.getElementById("efKpiAuthVal");
    var kpiAuthSub = document.getElementById("efKpiAuthSub");

    var kpiLinksCard = document.getElementById("efKpiLinksCard");
    var kpiLinksVal = document.getElementById("efKpiLinksVal");
    var kpiLinksSub = document.getElementById("efKpiLinksSub");

    var findingsList = document.getElementById("efFindingsList");
    var dnsBox = document.getElementById("efDnsCheckBox");
    var linksBox = document.getElementById("efLinksBox");
    var reportPre = document.getElementById("efReportPre");

    var activeMode = "quick";
    var lastReportText = "";
    var runSeq = 0;

    function setMode(mode) {
      activeMode = mode === "raw" ? "raw" : "quick";
      if (quickBtn) {
        quickBtn.classList.toggle("active", activeMode === "quick");
        quickBtn.setAttribute("aria-selected", activeMode === "quick" ? "true" : "false");
      }
      if (rawBtn) {
        rawBtn.classList.toggle("active", activeMode === "raw");
        rawBtn.setAttribute("aria-selected", activeMode === "raw" ? "true" : "false");
      }
      if (quickPanel) quickPanel.toggleAttribute("hidden", activeMode !== "quick");
      if (rawPanel) rawPanel.toggleAttribute("hidden", activeMode !== "raw");
    }

    function setKpiState(card, state) {
      if (!card) return;
      card.classList.remove("state-ok", "state-warn", "state-err");
      if (state) card.classList.add("state-" + state);
    }

    function renderFindings(items) {
      if (!findingsList) return;
      clearNode(findingsList);
      for (var i = 0; i < items.length; i++) {
        var f = items[i];
        var box = el("div", "finding-item sev-" + f.sev);
        var head = el("div", "finding-head");
        head.appendChild(el("span", "", f.title));
        var badgeLabel = f.sev === "err" ? "HIGH RISK" : (f.sev === "warn" ? "CAUTION" : (f.sev === "ok" ? "PASS" : "INFO"));
        var badgeCls = f.sev === "err" ? "badge badge-err" : (f.sev === "warn" ? "badge badge-warn" : (f.sev === "ok" ? "badge badge-ok" : "badge"));
        head.appendChild(el("span", badgeCls, badgeLabel));
        box.appendChild(head);
        box.appendChild(el("div", "finding-detail", f.detail));
        findingsList.appendChild(box);
      }
    }

    function renderLinks(links) {
      if (!linksBox) return;
      clearNode(linksBox);
      if (!links || links.length === 0) {
        linksBox.appendChild(el("div", "finding-detail", "No URLs or HTML links detected in the submitted body."));
        return;
      }
      for (var i = 0; i < links.length; i++) {
        var lk = links[i];
        var item = el("div", "link-item");
        var head = el("div", "finding-head");
        head.appendChild(el("span", "", lk.host || lk.href));
        var badgeCls = lk.severity === "err" ? "badge badge-err" : (lk.severity === "warn" ? "badge badge-warn" : "badge badge-ok");
        var badgeTxt = lk.severity === "err" ? "SPOOF / RISK" : (lk.severity === "warn" ? "CAUTION" : "CLEAN");
        head.appendChild(el("span", badgeCls, badgeTxt));
        item.appendChild(head);
        item.appendChild(el("div", "finding-detail", "Href: " + lk.href));
        if (lk.anchor) {
          item.appendChild(el("div", "finding-detail", "Anchor text: " + lk.anchor));
        }
        if (lk.flags.length > 0) {
          item.appendChild(el("div", "finding-detail", "Flags: " + lk.flags.join(" | ")));
        } else {
          item.appendChild(el("div", "finding-detail", "No deceptive redirect, IP literal, shortener, or mismatch detected."));
        }
        linksBox.appendChild(item);
      }
    }

    function renderDnsStatus(dns) {
      if (!dnsBox) return;
      clearNode(dnsBox);
      if (!dns || dns.skipped) {
        dnsBox.appendChild(el("div", "finding-detail", "Enter a sender email with a domain to run live 1.1.1.1 DoH MX, SPF, and DMARC verification."));
        return;
      }
      if (dns.offline) {
        dnsBox.appendChild(el("div", "finding-detail", "Live Cloudflare 1.1.1.1 DoH lookup unavailable (" + dns.error + "). Local header & link forensics remain active."));
        return;
      }
      function addRow(label, val, ok) {
        var row = el("div", "dns-row");
        row.appendChild(el("strong", "", label));
        var span = el("span", "dns-val", val);
        if (!ok) span.style.color = "var(--warn)";
        row.appendChild(span);
        dnsBox.appendChild(row);
      }
      addRow("Domain", dns.domain + (dns.nxdomain ? " (NXDOMAIN - DOES NOT EXIST)" : ""), !dns.nxdomain);
      addRow("MX Mail Servers", dns.mx.length ? dns.mx.slice(0, 2).join(", ") : "None published", dns.mx.length > 0);
      addRow("SPF Policy (TXT)", dns.spf.length ? dns.spf[0] : "Missing v=spf1 record", dns.spf.length > 0);
      addRow("DMARC (_dmarc)", dns.dmarc.length ? dns.dmarc[0] : "Missing v=DMARC1 record", dns.dmarc.length > 0);
    }

    function runAnalysis() {
      var seq = ++runSeq;
      var ui = window.EMAIL_UI || {};
      var fromObj, replyObj, returnObj, subject, body, authInfo, displayOverride, links;

      if (activeMode === "raw") {
        var rawVal = inRaw ? inRaw.value : "";
        var parsed = parseRawEmail(rawVal);
        fromObj = parsed.from;
        replyObj = parsed.replyTo;
        returnObj = parsed.returnPath;
        subject = parsed.subject;
        body = parsed.body;
        displayOverride = parsed.from.displayName;
        authInfo = parseAuthResults(parsed.authResults, parsed.receivedSpf, parsed.dkimDomains, parsed.from.domain);
        links = parsed.links;
      } else {
        var rawFromText = inFrom ? inFrom.value : "";
        fromObj = extractEmailAddress(rawFromText);
        if (!fromObj.email && rawFromText.indexOf(".") !== -1 && rawFromText.indexOf("@") === -1) {
          fromObj = { displayName: "", email: "sender@" + normalizeDomain(rawFromText), local: "sender", domain: normalizeDomain(rawFromText) };
        }
        replyObj = extractEmailAddress(inReply ? inReply.value : "");
        returnObj = { displayName: "", email: "", local: "", domain: "" };
        displayOverride = (inDisplay ? inDisplay.value.trim() : "") || fromObj.displayName;
        subject = inSubject ? inSubject.value : "";
        body = inBody ? inBody.value : "";
        authInfo = parseAuthResults("", "", [], fromObj.domain);
        links = extractLinks(body);
      }

      if (!fromObj.email && !subject.trim() && !body.trim()) {
        if (orbEl) orbEl.className = "status-orb";
        if (titleEl) titleEl.textContent = ui.readyTitle || "Paste an Email, Header, or Choose a Preset";
        if (detailEl) detailEl.textContent = ui.readyDetail || "Runs 100% inside your browser. Zero uploads to any server.";
        if (scoreBarVal) scoreBarVal.textContent = "0 / 100";
        if (scoreBarFill) { scoreBarFill.style.width = "0%"; scoreBarFill.className = "score-fill"; }
        if (kpiScoreVal) kpiScoreVal.textContent = "--";
        if (kpiScoreSub) kpiScoreSub.textContent = "Awaiting analysis";
        if (kpiIdVal) kpiIdVal.textContent = "--";
        if (kpiIdSub) kpiIdSub.textContent = "Sender vs Display Name";
        if (kpiAuthVal) kpiAuthVal.textContent = "--";
        if (kpiAuthSub) kpiAuthSub.textContent = "SPF / DKIM / DMARC / DoH";
        if (kpiLinksVal) kpiLinksVal.textContent = "--";
        if (kpiLinksSub) kpiLinksSub.textContent = "URLs & trigger phrases";
        lastReportText = "";
        if (reportPre) reportPre.textContent = "";
        setKpiState(kpiScoreCard, "");
        setKpiState(kpiIdCard, "");
        setKpiState(kpiAuthCard, "");
        setKpiState(kpiLinksCard, "");
        renderFindings([{ sev: "info", title: "Awaiting Input", detail: "Use Quick Check, switch to Raw Header / .eml mode, or click PayPal Spoof / Fake Google TOS / Legit Receipt above." }]);
        renderLinks([]);
        renderDnsStatus({ skipped: true });
        return;
      }

      var idRes = analyzeIdentity(fromObj, replyObj, returnObj, displayOverride);
      var phraseRes = scanPhrases(subject, body);

      var linkScore = 0;
      var riskyLinks = 0;
      for (var i = 0; i < links.length; i++) {
        if (links[i].score > 0) linkScore = Math.max(linkScore, links[i].score);
        if (links[i].severity === "err" || links[i].severity === "warn") riskyLinks++;
      }

      var allFindings = [];
      allFindings = allFindings.concat(idRes.findings);
      allFindings = allFindings.concat(authInfo.findings);

      if (phraseRes.triggers.length > 0) {
        for (var t = 0; t < phraseRes.triggers.length; t++) {
          var tr = phraseRes.triggers[t];
          allFindings.push({
            sev: "warn",
            title: "Phishing Trigger: " + tr.category,
            detail: "Matched phrases: \"" + tr.matches.join("\", \"") + "\""
          });
        }
      } else {
        allFindings.push({
          sev: "ok",
          title: "No High-Risk Urgency or OTP Lures",
          detail: "Subject and body do not contain common credential-harvesting or gift-card coercion patterns."
        });
      }

      var baseScore = idRes.score + authInfo.score + linkScore + phraseRes.score;

      function finalizeAndRender(dnsResult) {
        if (seq !== runSeq) return;
        var totalScore = baseScore;
        var finalFindings = allFindings.slice();

        if (dnsResult && !dnsResult.skipped && !dnsResult.offline) {
          if (dnsResult.nxdomain) {
            totalScore += 42;
            finalFindings.unshift({
              sev: "err",
              title: "Sender Domain Does Not Exist (NXDOMAIN)",
              detail: "Cloudflare 1.1.1.1 DoH confirms '" + dnsResult.domain + "' has no DNS zone."
            });
          } else {
            if (dnsResult.mx.length === 0) {
              totalScore += 16;
              finalFindings.push({
                sev: "warn",
                title: "Sender Domain Has No MX Records",
                detail: "Domain '" + dnsResult.domain + "' publishes no mail exchanger (MX) records in live DNS."
              });
            }
            if (dnsResult.spf.length === 0) {
              totalScore += 10;
              finalFindings.push({
                sev: "warn",
                title: "Sender Domain Missing SPF Policy",
                detail: "Live 1.1.1.1 DoH found no v=spf1 TXT record for '" + dnsResult.domain + "'."
              });
            }
            if (dnsResult.dmarc.length === 0) {
              totalScore += 10;
              finalFindings.push({
                sev: "warn",
                title: "Sender Domain Missing DMARC Policy",
                detail: "Live 1.1.1.1 DoH found no _dmarc." + dnsResult.domain + " record, making domain spoofing easier."
              });
            } else {
              totalScore -= 4;
              finalFindings.push({
                sev: "ok",
                title: "Live DNS Published SPF & DMARC",
                detail: "Cloudflare 1.1.1.1 DoH verified MX, SPF, and DMARC records on '" + dnsResult.domain + "'."
              });
            }
          }
        }

        totalScore = Math.max(0, Math.min(100, Math.round(totalScore)));

        var verdictState = "ok";
        var verdictTitle = ui.verdictLegit || "LIKELY LEGITIMATE";
        var verdictDetail = ui.detailLegit || "Sender domain, DNS posture, links, and message wording show low phishing risk.";

        if (totalScore >= 55) {
          verdictState = "err";
          verdictTitle = ui.verdictFake || "LIKELY FAKE / PHISHING";
          verdictDetail = ui.detailFake || "Multiple high-severity spoofing, homograph, link mismatch, or authentication failures detected.";
        } else if (totalScore >= 25) {
          verdictState = "warn";
          verdictTitle = ui.verdictSuspicious || "SUSPICIOUS / CAUTION";
          verdictDetail = ui.detailSuspicious || "Caution advised: review sender alignment, missing DNS policies, or urgency cues before clicking.";
        }

        if (orbEl) orbEl.className = "status-orb " + verdictState;
        if (titleEl) titleEl.textContent = verdictTitle;
        if (detailEl) detailEl.textContent = verdictDetail;
        if (scoreBarVal) scoreBarVal.textContent = totalScore + " / 100";
        if (scoreBarFill) {
          scoreBarFill.style.width = totalScore + "%";
          scoreBarFill.className = "score-fill " + verdictState;
        }

        if (kpiScoreVal) kpiScoreVal.textContent = totalScore + " / 100";
        if (kpiScoreSub) kpiScoreSub.textContent = verdictState === "err" ? "High Phishing Risk" : (verdictState === "warn" ? "Elevated Caution" : "Low Risk Signal");
        setKpiState(kpiScoreCard, verdictState);

        if (kpiIdVal) kpiIdVal.textContent = idRes.status;
        if (kpiIdSub) kpiIdSub.textContent = fromObj.domain ? "@" + fromObj.domain : "No sender domain";
        setKpiState(kpiIdCard, idRes.score >= 28 ? "err" : (idRes.score >= 12 ? "warn" : "ok"));

        var authSummary = authInfo.spf === "unverified"
          ? (dnsResult && !dnsResult.skipped && !dnsResult.offline ? (dnsResult.spf.length && dnsResult.dmarc.length ? "DNS SPF+DMARC" : "Weak DNS") : "Headerless")
          : ("SPF:" + authInfo.spf.toUpperCase() + " DMARC:" + authInfo.dmarc.toUpperCase());
        var authState = (authInfo.spf === "fail" || authInfo.spf === "softfail" || authInfo.dkim === "fail" || authInfo.dmarc === "fail")
          ? "err"
          : (authInfo.spf === "pass" && authInfo.dmarc === "pass" ? "ok" : "warn");
        if (authInfo.spf === "unverified" && dnsResult && !dnsResult.offline && !dnsResult.skipped) {
          authState = (dnsResult.spf.length && dnsResult.dmarc.length && !dnsResult.nxdomain) ? "ok" : "warn";
        }
        if (kpiAuthVal) kpiAuthVal.textContent = authSummary;
        if (kpiAuthSub) kpiAuthSub.textContent = "DKIM: " + authInfo.dkim + " | DoH 1.1.1.1";
        setKpiState(kpiAuthCard, authState);

        var linkState = riskyLinks > 0 && linkScore >= 26 ? "err" : (riskyLinks > 0 || phraseRes.triggers.length > 0 ? "warn" : "ok");
        if (kpiLinksVal) kpiLinksVal.textContent = links.length + " URL" + (links.length === 1 ? "" : "s") + " / " + phraseRes.triggers.length + " Bait";
        if (kpiLinksSub) kpiLinksSub.textContent = riskyLinks > 0 ? riskyLinks + " risky link(s) flagged" : "Links & wording scanned";
        setKpiState(kpiLinksCard, linkState);

        renderFindings(finalFindings);
        renderLinks(links);
        renderDnsStatus(dnsResult);

        var reportLines = [
          "=== IsThisEmailFake Forensic Report ===",
          "Verdict: " + verdictTitle + " (Risk Score: " + totalScore + "/100)",
          "From: " + (fromObj.email || "(none)") + (displayOverride ? " [Display: " + displayOverride + "]" : ""),
          "Reply-To: " + (replyObj.email || "(none)"),
          "Header Auth: SPF=" + authInfo.spf + " | DKIM=" + authInfo.dkim + " | DMARC=" + authInfo.dmarc,
          "Links Found: " + links.length + " (Flagged: " + riskyLinks + ")",
          "Findings:"
        ];
        for (var r = 0; r < finalFindings.length; r++) {
          reportLines.push("- [" + finalFindings[r].sev.toUpperCase() + "] " + finalFindings[r].title + ": " + finalFindings[r].detail);
        }
        lastReportText = reportLines.join("\n");
        if (reportPre) reportPre.textContent = lastReportText;
      }

      renderDnsStatus({ skipped: false, offline: false, domain: fromObj.domain || "", mx: ["Checking..."], spf: ["Checking..."], dmarc: ["Checking..."] });

      if (fromObj.domain) {
        inspectSenderDns(fromObj.domain).then(finalizeAndRender);
      } else {
        finalizeAndRender({ skipped: true });
      }
    }

    function loadPreset(key) {
      var p = PRESETS[key];
      if (!p) return;
      if (p.mode === "raw") {
        setMode("raw");
        if (inRaw) inRaw.value = p.raw;
      } else {
        setMode("quick");
        if (inDisplay) inDisplay.value = p.displayName || "";
        if (inFrom) inFrom.value = p.fromEmail || "";
        if (inReply) inReply.value = p.replyTo || "";
        if (inSubject) inSubject.value = p.subject || "";
        if (inBody) inBody.value = p.body || "";
      }
      runAnalysis();
    }

    if (quickBtn) quickBtn.addEventListener("click", function () { setMode("quick"); });
    if (rawBtn) rawBtn.addEventListener("click", function () { setMode("raw"); });
    if (analyzeBtn) analyzeBtn.addEventListener("click", runAnalysis);

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (inDisplay) inDisplay.value = "";
        if (inFrom) inFrom.value = "";
        if (inReply) inReply.value = "";
        if (inSubject) inSubject.value = "";
        if (inBody) inBody.value = "";
        if (inRaw) inRaw.value = "";
        lastReportText = "";
        if (reportPre) reportPre.textContent = "";
        runAnalysis();
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        if (!lastReportText) return;
        if (window.emailCopyText) {
          window.emailCopyText(lastReportText, copyBtn);
        }
      });
    }

    if (presetPaypal) presetPaypal.addEventListener("click", function () { loadPreset("paypal"); });
    if (presetGoogle) presetGoogle.addEventListener("click", function () { loadPreset("google"); });
    if (presetLegit) presetLegit.addEventListener("click", function () { loadPreset("legit"); });

    // Support ?preset=paypal|google|legit deep link from Examples Lab
    var params = new URLSearchParams(window.location.search);
    var urlPreset = params.get("preset");
    if (urlPreset && PRESETS[urlPreset]) {
      loadPreset(urlPreset);
    } else {
      runAnalysis();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initConsole);
  } else {
    initConsole();
  }
})();
