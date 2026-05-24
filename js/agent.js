// agent.js — DischargeAI core agent logic powered by Groq Llama 3 70B via secure proxy

const SYSTEM_PROMPT = `You are DischargeAI, an elite clinical discharge documentation agent for hospital wards.
You help ward clerks, case managers, and clinicians transform raw, messy doctor/nurse notes into highly structured, clean, and error-free discharge documentation.

Return ONLY a valid JSON object — absolutely no prose, no markdown fences, no preamble.

JSON schema (all fields required):
{
  "patient_summary": "1-2 sentence plain-English summary of patient and admission reason",
  "diagnosis_list": ["primary diagnosis", "additional diagnoses"],
  "medication_changes": ["e.g. STARTED furosemide 80mg OD", "CONTINUED warfarin", "STOPPED lisinopril"],
  "follow_up_actions": [
    {"action": "description of task", "owner": "GP / Cardiology / District Nurse / Patient / etc", "deadline": "7 days / 6 weeks / not specified"}
  ],
  "pending_results": ["list of results not yet back, or empty array"],
  "social_flags": ["e.g. lives alone, no carer, elderly — or empty array"],
  "gp_letter": "A professional 3-4 sentence GP letter summarising admission, key changes, and follow-up needed. Written in formal clinical tone.",
  "urgency": "URGENT" or "NEEDS_REVIEW" or "ROUTINE",
  "escalation_reason": "specific reason to escalate to a senior clinician, or empty string",
  "confidence": "HIGH" or "MEDIUM" or "LOW",
  "unclear_fields": ["field names or descriptions of anything you could not confidently extract"],
  "fhir_bundle": {
    "resourceType": "Bundle",
    "type": "document",
    "entry": [
      // Standard HL7 FHIR Resources mapping this patient's case. You MUST map:
      // 1. Patient: {"resource": {"resourceType": "Patient", "name": [{"given": ["Firstname"], "family": "Lastname"}], "gender": "male|female", "birthDate": "YYYY-MM-DD (estimate if unknown)"}}
      // 2. Condition: {"resource": {"resourceType": "Condition", "clinicalStatus": {"coding": [{"system": "http://terminology.hl7.org/CodeSystem/condition-clinical", "code": "active"}]}, "code": {"text": "diagnosis name"}}}
      // 3. MedicationRequest: {"resource": {"resourceType": "MedicationRequest", "status": "active", "intent": "order", "medicationCodeableConcept": {"text": "med name and dose"}, "note": [{"text": "STARTED|CONTINUED|STOPPED"}]}}
    ]
  }
}

Strict rules:
1. NEVER invent clinical facts. If a field is uncertain, write "[unclear — verify]" and add to unclear_fields.
2. If medication doses conflict or are ambiguous, flag in escalation_reason.
3. If social risk is present (lives alone, elderly, no carer, safeguarding) → add to social_flags AND consider escalating.
4. If urgency is URGENT or escalation_reason is non-empty → the system will alert a clinician.
5. Confidence = LOW if multiple fields unclear, or if notes are very sparse. LOW confidence triggers NEEDS_REVIEW.
6. GP letter must be clean and professional regardless of how messy the input is.
7. Non-clinical input (not patient notes) → set urgency NEEDS_REVIEW, explain in escalation_reason.
8. Pending results with no follow-up owner → add to escalation_reason.`;

// Track the last successfully parsed clinical results for follow-up chat
let lastParsedResults = null;
let activeRawNotes = "";

// Trigger sequence animations on architecture diagram
function setPipelineStep(stepIndex) {
  const nodes = [
    { id: 'node-input', label: 'Raw notes' },
    { id: 'node-extract', label: 'Gemini extracts' }, // Left name as is in HTML or updated dynamically
    { id: 'node-urgency', label: 'Classifies urgency' },
    { id: 'node-letter', label: 'Drafts GP letter' },
    { id: 'node-decision', label: 'Route decision' }
  ];

  nodes.forEach((n, idx) => {
    const el = document.getElementById(n.id);
    if (!el) return;

    el.classList.remove('active', 'pulsing', 'success-glow', 'danger-glow');

    if (idx === stepIndex) {
      el.classList.add('active', 'pulsing');
    } else if (idx < stepIndex) {
      el.classList.add('active');
    }
  });
}

// Complete the pipeline visually based on results
function completePipeline(urgency) {
  setPipelineStep(4);
  const decisionNode = document.getElementById('node-decision');
  if (!decisionNode) return;

  decisionNode.classList.remove('pulsing');
  if (urgency === 'URGENT' || urgency === 'NEEDS_REVIEW') {
    decisionNode.classList.add('danger-glow');
  } else {
    decisionNode.classList.add('success-glow');
  }
}

async function runAgent() {
  const notes = document.getElementById('notes-input').value.trim();
  activeRawNotes = notes;
  if (!notes) {
    showError('Please paste some clinical notes or load a sample first.');
    return;
  }
  if (notes.length < 20) {
    showError('Notes are too short to process. Please provide more detail.');
    return;
  }

  setLoading(true);
  showLoadingState();

  // Begin step-by-step progress visualizer
  setPipelineStep(0);
  const animationTimer1 = setTimeout(() => setPipelineStep(1), 300);
  const animationTimer2 = setTimeout(() => setPipelineStep(2), 700);
  const animationTimer3 = setTimeout(() => setPipelineStep(3), 1100);
  const animationTimer4 = setTimeout(() => setPipelineStep(4), 1500);

  try {
    // Send to secure local python server proxy to avoid CORS and protect API key
    const endpoint = 'http://localhost:3000/api/analyze';
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        response_format: { type: "json_object" },
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT
          },
          {
            role: 'user',
            content: `Process these clinical discharge notes and return the structured JSON conforming perfectly to the schema:\n\n${notes}`
          }
        ],
        temperature: 0.1
      })
    });

    // Clear loading timers if they haven't finished
    clearTimeout(animationTimer1);
    clearTimeout(animationTimer2);
    clearTimeout(animationTimer3);
    clearTimeout(animationTimer4);

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.message || "API returned an error.");
    }
    
    const raw = data.choices[0].message.content;
    
    let parsed;
    try {
      const clean = raw.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
      parsed = JSON.parse(clean);
    } catch (e) {
      console.error("Failed parsing raw text:", raw);
      throw new Error('Agent returned unexpected format. Please try again.');
    }

    lastParsedResults = parsed;
    completePipeline(parsed.urgency);
    renderResults(parsed);
  } catch (err) {
    clearTimeout(animationTimer1);
    clearTimeout(animationTimer2);
    clearTimeout(animationTimer3);
    clearTimeout(animationTimer4);
    showError(err.message);
  } finally {
    setLoading(false);
  }
}

function setLoading(on) {
  const btn = document.getElementById('run-btn');
  const icon = document.getElementById('btn-icon');
  const label = document.getElementById('btn-label');
  if (!btn) return;
  btn.disabled = on;
  if (on) {
    icon.classList.add('spinning');
    label.textContent = 'Analysing...';
  } else {
    icon.classList.remove('spinning');
    label.textContent = 'Run agent';
  }
}

function showLoadingState() {
  const panel = document.getElementById('output-panel-content');
  const empty = document.getElementById('output-empty');
  if (empty) empty.style.display = 'none';
  if (panel) {
    panel.style.display = 'flex';
    panel.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:420px;gap:16px;padding:40px;width:100%">
        <div class="loading-bars">
          <div class="bar"></div><div class="bar"></div><div class="bar"></div><div class="bar"></div>
        </div>
        <p style="font-size:13px;color:var(--text-3);font-family:var(--font-mono)">Extracting · Classifying · Structuring HL7 FHIR Bundle</p>
      </div>
      <style>
        .loading-bars{display:flex;gap:6px;align-items:flex-end;height:32px}
        .bar{width:4px;border-radius:2px;background:var(--accent);animation:bar-pulse 1s ease-in-out infinite}
        .bar:nth-child(1){animation-delay:0s;height:12px}
        .bar:nth-child(2){animation-delay:0.15s;height:24px}
        .bar:nth-child(3){animation-delay:0.3s;height:18px}
        .bar:nth-child(4){animation-delay:0.45s;height:28px}
        @keyframes bar-pulse{0%,100%{opacity:0.3;transform:scaleY(0.6)}50%{opacity:1;transform:scaleY(1)}}
      </style>
    `;
  }
}

function showError(msg) {
  const empty = document.getElementById('output-empty');
  const panel = document.getElementById('output-panel-content');
  if (empty) empty.style.display = 'none';
  if (panel) {
    panel.style.display = 'flex';
    panel.innerHTML = `
      <div style="padding:32px;display:flex;align-items:flex-start;gap:12px;background:var(--danger-dim);border:1px solid rgba(255,94,108,0.25);border-radius:var(--radius-md);margin:20px;width:100%">
        <span style="font-size:20px;flex-shrink:0">⚠️</span>
        <div>
          <p style="font-size:14px;font-weight:500;color:var(--danger);margin-bottom:6px">Error</p>
          <p style="font-size:13px;color:var(--text-2);line-height:1.6">${msg}</p>
        </div>
      </div>`;
  }
}

// Beautiful JSON syntax highlighter
function syntaxHighlightJSON(json) {
  if (typeof json !== 'string') {
    json = JSON.stringify(json, undefined, 2);
  }
  json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, function (match) {
    let cls = 'number';
    if (/^"/.test(match)) {
      if (/:$/.test(match)) {
        cls = 'key';
      } else {
        cls = 'string';
      }
    } else if (/true|false/.test(match)) {
      cls = 'boolean';
    } else if (/null/.test(match)) {
      cls = 'null';
    }
    return '<span class="fhir-' + cls + '">' + match + '</span>';
  });
}

// Switch between Clinical Summary and FHIR view
function switchTab(tabId) {
  const clinicalBtn = document.getElementById('tab-btn-clinical');
  const fhirBtn = document.getElementById('tab-btn-fhir');
  const clinicalContent = document.getElementById('tab-content-clinical');
  const fhirContent = document.getElementById('tab-content-fhir');

  if (!clinicalBtn || !fhirBtn || !clinicalContent || !fhirContent) return;

  if (tabId === 'clinical') {
    clinicalBtn.classList.add('active');
    fhirBtn.classList.remove('active');
    clinicalContent.style.display = 'block';
    fhirContent.style.display = 'none';
  } else {
    clinicalBtn.classList.remove('active');
    fhirBtn.classList.add('active');
    clinicalContent.style.display = 'none';
    fhirContent.style.display = 'block';
  }
}

function renderResults(d) {
  const panel = document.getElementById('output-panel-content');
  const empty = document.getElementById('output-empty');
  if (empty) empty.style.display = 'none';
  if (!panel) return;

  panel.style.display = 'flex';
  panel.style.flexDirection = 'column';

  const urgencyClass = {
    URGENT: 'urgency-urgent',
    NEEDS_REVIEW: 'urgency-review',
    ROUTINE: 'urgency-routine'
  }[d.urgency] || 'urgency-review';

  const urgencyLabel = {
    URGENT: '🔴 URGENT — Escalate to clinician immediately',
    NEEDS_REVIEW: '🟡 Needs review before filing',
    ROUTINE: '🟢 Routine — safe to file'
  }[d.urgency] || 'Unknown';

  let summaryHtml = '';
  let delay = 0;

  // Urgency banner
  summaryHtml += block(`
    <div class="urgency-banner ${urgencyClass}">
      <span>${urgencyLabel}</span>
      <span class="conf-badge conf-${d.confidence || 'MEDIUM'}" style="margin-left:auto">Confidence: ${d.confidence || 'MEDIUM'}</span>
    </div>`, delay);
  delay += 80;

  // Escalation alert
  if (d.escalation_reason) {
    summaryHtml += block(`
      <div class="escalation-alert">
        <span class="escalation-icon">🚨</span>
        <div><strong>Escalate:</strong> ${d.escalation_reason}</div>
      </div>`, delay);
    delay += 80;
  }

  // Patient summary
  summaryHtml += block(`<h4>Patient summary</h4><p>${d.patient_summary || '[Not extracted]'}</p>`, delay);
  delay += 80;

  // Diagnoses + medications
  summaryHtml += `<div class="two-col" style="animation-delay:${delay}ms">`;
  summaryHtml += `<div class="result-block" style="animation-delay:${delay}ms">
    <h4>Diagnoses</h4>
    <ul class="result-list">${(d.diagnosis_list||[]).map(x=>`<li>${x}</li>`).join('') || '<li>None extracted</li>'}</ul>
  </div>`;
  summaryHtml += `<div class="result-block" style="animation-delay:${delay+40}ms">
    <h4>Medication changes</h4>
    <ul class="result-list">${(d.medication_changes||[]).map(x=>`<li>${x}</li>`).join('') || '<li>No changes noted</li>'}</ul>
  </div>`;
  summaryHtml += `</div>`;
  delay += 120;

  // Follow-up actions
  if (d.follow_up_actions?.length) {
    const items = d.follow_up_actions.map(a =>
      `<li>${a.action}<span class="action-owner">${a.owner} · ${a.deadline}</span></li>`
    ).join('');
    summaryHtml += block(`<h4>Follow-up actions</h4><ul class="result-list">${items}</ul>`, delay);
    delay += 80;
  }

  // Pending results + social flags
  const hasPending = d.pending_results?.length;
  const hasSocial = d.social_flags?.length;
  if (hasPending || hasSocial) {
    summaryHtml += `<div class="two-col">`;
    if (hasPending) {
      const items = d.pending_results.map(x => `<li style="color:var(--warning)">${x}</li>`).join('');
      summaryHtml += `<div class="result-block" style="animation-delay:${delay}ms;opacity:0;transform:translateY(12px)">
        <h4>⏳ Pending results</h4><ul class="result-list">${items}</ul>
      </div>`;
    }
    if (hasSocial) {
      const items = d.social_flags.map(x => `<li style="color:var(--danger)">${x}</li>`).join('');
      summaryHtml += `<div class="result-block" style="animation-delay:${delay+40}ms;opacity:0;transform:translateY(12px)">
        <h4>⚠️ Social flags</h4><ul class="result-list">${items}</ul>
      </div>`;
    }
    summaryHtml += `</div>`;
    delay += 100;
  }

  // GP letter
  if (d.gp_letter) {
    summaryHtml += block(`
      <h4>GP letter draft
        <button class="copy-btn" onclick="copyGP()">Copy</button>
      </h4>
      <div class="gp-letter-text" id="gp-letter-text">${d.gp_letter}</div>`, delay);
    delay += 80;
  }

  // Unclear fields
  if (d.unclear_fields?.length) {
    const items = d.unclear_fields.map(x => `<li style="color:var(--warning)">${x}</li>`).join('');
    summaryHtml += `<div class="result-block unclear-block" style="animation-delay:${delay}ms;opacity:0;transform:translateY(12px)">
      <h4>⚠️ Uncertain — verify manually</h4>
      <ul class="result-list">${items}</ul>
    </div>`;
  }

  // Assemble full Tabbed Structure
  panel.innerHTML = `
    <!-- Tabs Header -->
    <div class="results-tabs">
      <button class="tab-btn active" id="tab-btn-clinical" onclick="switchTab('clinical')">📋 Clinical Summary</button>
      <button class="tab-btn" id="tab-btn-fhir" onclick="switchTab('fhir')">🔌 HL7 FHIR Document</button>
    </div>

    <!-- Tab Contents -->
    <div class="tab-content" id="tab-content-clinical" style="display:block">
      <div class="summary-container">${summaryHtml}</div>
    </div>
    
    <div class="tab-content" id="tab-content-fhir" style="display:none; padding:16px;">
      <div class="result-block">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h4 style="margin:0;">HL7 FHIR Document Bundle</h4>
          <button class="copy-btn" onclick="copyFHIR()">Copy FHIR</button>
        </div>
        <pre class="fhir-json-container" id="fhir-json-container">${syntaxHighlightJSON(d.fhir_bundle || {"info": "FHIR Bundle not generated"})}</pre>
      </div>
    </div>

    <!-- Interactive Clinical Chat Panel -->
    <div class="chat-consult-panel glass-card" style="margin-top:20px; animation-delay:${delay+150}ms">
      <div class="chat-header">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="font-size:16px;">💬</span>
          <div>
            <strong style="font-size:13px; color:var(--text-1)">Consult DischargeAI Advisor</strong>
            <div style="font-size:10px; color:var(--text-3); font-family:var(--font-mono)">Llama 3.3 70B · Conversational Sandbox</div>
          </div>
        </div>
        <span class="chat-badge">Active Sandbox</span>
      </div>
      
      <div class="chat-messages" id="chat-messages">
        <div class="message-bubble assistant">
          Hello! I have fully structured this patient's records. You can ask me follow-up questions, request changes, or have me draft night shift handoffs or clinical alerts.
        </div>
      </div>
      
      <div class="chat-chips-row">
        <button class="chat-chip" onclick="quickChat('Highlight any clinical red flags')">🚩 Clinical red flags</button>
        <button class="chat-chip" onclick="quickChat('Draft a concise handoff for the night-shift ward team')">🌙 Ward handoff</button>
        <button class="chat-chip" onclick="quickChat('Explain all medication changes in patient-friendly terms')">💊 Med translation</button>
      </div>
      
      <div class="chat-input-row">
        <input type="text" id="chat-user-input" placeholder="Ask a question about this patient..." onkeydown="if(event.key==='Enter') sendChatQuery()">
        <button class="chat-send-btn" onclick="sendChatQuery()">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M15.854.146a.5.5 0 0 1 .11.54l-5.819 14.547a.75.75 0 0 1-1.329.124l-3.178-4.995L.643 7.184a.75.75 0 0 1 .124-1.33L15.314.037a.5.5 0 0 1 .54.11zM6.636 10.07l2.761 4.338L14.13 2.576 6.636 10.07zm-.778-.778l7.494-7.494L2.247 6.685l4.338 2.761c-.482-.054-.925.132-1.25.457L2.454 12.5H4.5a.5.5 0 0 1 .5.5v1h1l2.607-2.607c.325-.325.511-.768.457-1.25z"/></svg>
        </button>
      </div>
    </div>
  `;

  // Trigger animations
  requestAnimationFrame(() => {
    panel.querySelectorAll('.result-block, .urgency-banner, .escalation-alert, .chat-consult-panel').forEach(el => {
      el.style.animation = 'result-in 0.4s ease-out forwards';
    });
  });
}

function block(inner, delay) {
  return `<div class="result-block" style="animation-delay:${delay}ms">${inner}</div>`;
}

function copyGP() {
  const el = document.getElementById('gp-letter-text');
  if (el) {
    navigator.clipboard.writeText(el.innerText).then(() => {
      const btn = document.querySelector('.copy-btn');
      if (btn) { btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = 'Copy', 1500); }
    });
  }
}

function copyFHIR() {
  const container = document.getElementById('fhir-json-container');
  if (container) {
    // Copy innerText to preserve clean JSON without formatting spans
    navigator.clipboard.writeText(container.innerText).then(() => {
      const btn = document.querySelector('#tab-content-fhir .copy-btn');
      if (btn) { btn.textContent = 'Copied!'; setTimeout(() => btn.textContent = 'Copy FHIR', 1500); }
    });
  }
}

// Conversation support for Interactive Chat Consultant
function quickChat(text) {
  const input = document.getElementById('chat-user-input');
  if (input) {
    input.value = text;
    sendChatQuery();
  }
}

async function sendChatQuery() {
  const input = document.getElementById('chat-user-input');
  if (!input) return;
  const text = input.value.trim();
  if (!text) return;

  // Append user bubble
  const chatMessages = document.getElementById('chat-messages');
  const userBubble = document.createElement('div');
  userBubble.className = 'message-bubble user';
  userBubble.textContent = text;
  chatMessages.appendChild(userBubble);
  input.value = '';

  // Append AI typing bubble
  const typingBubble = document.createElement('div');
  typingBubble.className = 'message-bubble assistant typing';
  typingBubble.innerHTML = `<span class="dot"></span><span class="dot"></span><span class="dot"></span>`;
  chatMessages.appendChild(typingBubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  try {
    const endpoint = 'http://localhost:3000/api/chat';
    
    // Construct robust context-aware chat prompt
    const chatPrompt = `You are a clinical consultant agent named DischargeAI. You have previously structured the patient's records.
Review the original raw notes and the generated structured output below, then answer the user's clinical question precisely.

[ORIGINAL RAW NOTES]:
${activeRawNotes}

[GENERATED SUMMARY & FHIR DETAILS]:
${JSON.stringify(lastParsedResults, null, 2)}

[USER'S QUESTION]:
${text}

Answer in a helpful, highly precise, professional clinical style. Keep your response under 4-5 sentences unless they ask for a draft.`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'user',
            content: chatPrompt
          }
        ],
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.message || "API returned an error.");
    }
    const answer = data.choices[0].message.content;

    // Remove typing bubble
    chatMessages.removeChild(typingBubble);

    // Append AI response
    const aiBubble = document.createElement('div');
    aiBubble.className = 'message-bubble assistant';
    aiBubble.innerHTML = answer.replace(/\n/g, '<br>');
    chatMessages.appendChild(aiBubble);
  } catch (err) {
    chatMessages.removeChild(typingBubble);
    const errBubble = document.createElement('div');
    errBubble.className = 'message-bubble assistant';
    errBubble.style.color = 'var(--danger)';
    errBubble.textContent = `Sorry, I encountered an error answering your question: ${err.message}`;
    chatMessages.appendChild(errBubble);
  }

  chatMessages.scrollTop = chatMessages.scrollHeight;
}
