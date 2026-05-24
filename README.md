# DischargeAI: Clinical Ward Handover Agent

**Author:** Sohaib Akhlaq
**Demo & Walkthrough:** [Watch on Loom](https://www.loom.com/share/fb7be2b3ed81455793fa6646d19e7825)

DischargeAI is an autonomous clinical agent engineered to resolve the time-intensive bottleneck of hospital ward handovers. By transforming unstructured, raw clinical notes into highly structured discharge summaries, GP letters, and HL7 FHIR bundles, the system drastically reduces administrative overhead for ward clerks and clinicians. 

The agent operates with a strict rule-based escalation framework, handling 80% of routine processing autonomously while explicitly identifying edge cases (e.g., medication conflicts, high-risk social flags, or critical pending lab results) for human intervention.

---

## Architecture & Data Flow

The application is designed with a zero-dependency frontend and a secure Python middleware proxy to prevent Cross-Origin Resource Sharing (CORS) issues and ensure API keys are never exposed to the client browser.

```mermaid
graph TD
    A[Unstructured Clinical Notes] --> B[Frontend Interface]
    B -->|POST /api/analyze| C[Secure Local Python Proxy]
    C -->|Bearer $GROQ_API_KEY| D[Groq Llama 3.3 70B]
    D -->|Structured JSON Output| C
    C --> B
    B --> E{Urgency Classifier}
    E -->|URGENT / NEEDS_REVIEW| F[Escalate to Clinician]
    E -->|ROUTINE| G[Auto-Generate GP Letter & FHIR]
```

---

## Deployment & Testing Environment

To ensure strict security and portability, the deployment system utilizes a local sandboxed environment. No third-party Node.js packages or complex environments are required.

### Prerequisites
- Python 3.x installed.
- A valid Groq API Key (Model used: `llama-3.3-70b-versatile`).

### 1. Configure the API Key securely
To prevent API key leakage, the system reads the key directly from your environment variables. 
**Never commit your API key to this repository.**

**On Windows (PowerShell):**
```powershell
$env:GROQ_API_KEY="gsk_your_api_key_here"
```

**On macOS / Linux:**
```bash
export GROQ_API_KEY="gsk_your_api_key_here"
```

### 2. Start the Secure Middleware Proxy
Once the environment variable is set, start the proxy server in the project directory:

```bash
python server.py
```

### 3. Access the Application
Open your web browser and navigate to:
**http://localhost:3000**

---

## Repository Structure

```text
dischargeai/
├── server.py           # Secure middleware proxy and API router
├── index.html          # Core frontend application 
├── writeup.html        # Detailed case study assessment write-up
├── css/
│   └── style.css       # Modular UI styling (Glassmorphism & Layouts)
├── js/
│   ├── agent.js        # Agentic logic, error handling, and DOM updates
│   ├── samples.js      # Sandbox clinical case studies for testing
│   └── animations.js   # Interaction observers
├── .gitignore          # Repository security exclusions
└── README.md           # Project documentation
```

---

## Escalation Protocol & Failure Handling

A critical requirement of clinical AI is graceful degradation. The agent adheres strictly to the following parameters:
- **No Hallucination:** Ambiguous data is assigned an explicit `[unclear — verify]` tag rather than a generated approximation.
- **Rule-based Branching:** Detection of any clinical red flags (e.g., patient lives alone post-operation) automatically bypasses the routine workflow and mandates clinical review.
- **Data Integrity:** Outputs are mapped precisely to the standard HL7 FHIR framework to ensure interoperability with existing Electronic Health Record (EHR) systems.
