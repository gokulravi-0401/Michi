import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = process.env.MICHI_DATA_DIR
  ? path.resolve(process.env.MICHI_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'roadmap.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      daily_study_minutes INTEGER NOT NULL DEFAULT 150,
      japanese_daily_minutes INTEGER NOT NULL DEFAULT 25,
      dark_mode INTEGER NOT NULL DEFAULT 1,
      current_phase_id INTEGER NOT NULL DEFAULT 1,
      reminder_daily_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_daily_time TEXT NOT NULL DEFAULT '19:00',
      reminder_incomplete_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_incomplete_time TEXT NOT NULL DEFAULT '21:30',
      reminder_weekly_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_weekly_day INTEGER NOT NULL DEFAULT 0,
      reminder_weekly_time TEXT NOT NULL DEFAULT '18:00',
      reminder_monthly_enabled INTEGER NOT NULL DEFAULT 1,
      reminder_deadline_enabled INTEGER NOT NULL DEFAULT 1,
      deadline_lead_days INTEGER NOT NULL DEFAULT 3,
      roadmap_pdf_name TEXT NOT NULL DEFAULT '',
      roadmap_pdf_notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS roadmap_phases (
      id INTEGER PRIMARY KEY,
      order_index INTEGER NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      target_hours INTEGER NOT NULL DEFAULT 40
    );

    CREATE TABLE IF NOT EXISTS roadmap_topics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phase_id INTEGER NOT NULL REFERENCES roadmap_phases(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      task_type TEXT NOT NULL DEFAULT 'learning',
      estimated_minutes INTEGER NOT NULL DEFAULT 60
    );

    CREATE TABLE IF NOT EXISTS user_topic_progress (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      topic_id INTEGER NOT NULL REFERENCES roadmap_topics(id) ON DELETE CASCADE,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (user_id, topic_id)
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      instructions TEXT NOT NULL DEFAULT '',
      expected_outcome TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'custom',
      priority TEXT NOT NULL DEFAULT 'medium',
      estimated_minutes INTEGER NOT NULL DEFAULT 45,
      scheduled_date TEXT NOT NULL,
      deadline TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      postponed_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      roadmap_topic_id INTEGER REFERENCES roadmap_topics(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS task_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      task_id INTEGER,
      task_title TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS weekly_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      week_start TEXT NOT NULL,
      objectives_json TEXT NOT NULL,
      topics_json TEXT NOT NULL,
      labs_json TEXT NOT NULL,
      revision_json TEXT NOT NULL,
      japanese_goal TEXT NOT NULL,
      english_goal TEXT NOT NULL,
      assessment TEXT NOT NULL,
      report_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, week_start)
    );

    CREATE TABLE IF NOT EXISTS monthly_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      month_key TEXT NOT NULL,
      objectives_json TEXT NOT NULL,
      topics_json TEXT NOT NULL,
      milestones_json TEXT NOT NULL,
      skills_json TEXT NOT NULL,
      career_milestone TEXT NOT NULL,
      mext_milestone TEXT NOT NULL,
      japanese_milestone TEXT NOT NULL,
      report_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, month_key)
    );

    CREATE TABLE IF NOT EXISTS mext_domains (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      interest_score INTEGER NOT NULL DEFAULT 3,
      feasibility_score INTEGER NOT NULL DEFAULT 3,
      research_potential_score INTEGER NOT NULL DEFAULT 3,
      lab_availability_score INTEGER NOT NULL DEFAULT 3,
      pros TEXT NOT NULL DEFAULT '',
      cons TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      is_shortlisted INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS mext_universities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      university_name TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      lab_name TEXT NOT NULL DEFAULT '',
      professor_name TEXT NOT NULL DEFAULT '',
      research_domain TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      contact_status TEXT NOT NULL DEFAULT 'researching',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS mext_checklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      due_date TEXT,
      date_confirmed INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS mext_academics (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      gpa_scale REAL NOT NULL DEFAULT 10.0,
      current_cgpa REAL NOT NULL DEFAULT 0.0,
      mext_score_estimate REAL NOT NULL DEFAULT 0.0,
      transcript_status TEXT NOT NULL DEFAULT 'not_started',
      recommendation_letters_count INTEGER NOT NULL DEFAULT 0,
      proposal_status TEXT NOT NULL DEFAULT 'exploring',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS japanese_progress (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      target_level TEXT NOT NULL DEFAULT 'N5',
      hiragana_mastered INTEGER NOT NULL DEFAULT 0,
      katakana_mastered INTEGER NOT NULL DEFAULT 0,
      vocab_learned INTEGER NOT NULL DEFAULT 0,
      kanji_learned INTEGER NOT NULL DEFAULT 0,
      grammar_topics_completed INTEGER NOT NULL DEFAULT 0,
      study_minutes_total INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS japanese_skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT 'N5',
      topic TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS japanese_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      level TEXT NOT NULL DEFAULT 'N5',
      test_name TEXT NOT NULL,
      score INTEGER NOT NULL DEFAULT 0,
      max_score INTEGER NOT NULL DEFAULT 180,
      test_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT ''
    );
  `);
}

interface SeedTopic {
  title: string;
  description: string;
  task_type: 'learning' | 'lab' | 'revision' | 'project';
  estimated_minutes: number;
}

interface SeedPhase {
  id: number;
  title: string;
  description: string;
  target_hours: number;
  topics: SeedTopic[];
}

const ROADMAP_SEED: SeedPhase[] = [
  {
    id: 1,
    title: 'Python and Programming Fundamentals',
    description: 'Core Python syntax, data structures, OOP, scripting, and automation for security and DevOps.',
    target_hours: 45,
    topics: [
      { title: 'Python Syntax, Control Flow & Functions', description: 'Variables, loops, functions, modules, and virtual environments (venv).', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Data Structures & File I/O', description: 'Lists, dicts, sets, tuples, JSON/CSV parsing, and exception handling.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'CLI Log Parser Script', description: 'Build a Python CLI tool that parses auth/access logs and summarizes suspicious IPs.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'OOP & Standard Library Automation', description: 'Classes, subprocess, pathlib, regex, and HTTP requests with requests/urllib.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Port & Service Banner Grabber', description: 'Write a clean, rate-limited Python socket script to inspect open ports.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Python Fundamentals Revision', description: 'Review core idioms, list comprehensions, debugging, and write unit tests with pytest.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 2,
    title: 'Linux and Networking',
    description: 'Linux administration, bash scripting, TCP/IP, DNS, HTTP, routing, and packet analysis.',
    target_hours: 50,
    topics: [
      { title: 'Linux Filesystem, Permissions & Processes', description: 'chmod, chown, systemd, ps/top, journalctl, and user/group management.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Bash Scripting & Text Processing', description: 'grep, awk, sed, pipes, cron jobs, and shell script automation.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'OSI Model, TCP/IP & Subnetting', description: 'IPv4/IPv6 addressing, CIDR, ARP, ICMP, TCP handshake, and UDP.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'DNS, HTTP/HTTPS & TLS Basics', description: 'How DNS resolution, HTTP headers, cookies, and TLS certificates work.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Packet Capture with Wireshark & tcpdump', description: 'Capture and filter live traffic; inspect DNS queries and TCP streams.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Linux & Networking Revision', description: 'Practice subnetting drills and troubleshoot broken network configs in a VM.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 3,
    title: 'Cybersecurity Fundamentals',
    description: 'CIA triad, threat modeling, cryptography, IAM, common vulnerabilities, and defense-in-depth.',
    target_hours: 45,
    topics: [
      { title: 'CIA Triad, Risk & Threat Modeling', description: 'Assets, threats, vulnerabilities, STRIDE, and risk assessment basics.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Applied Cryptography', description: 'Symmetric vs asymmetric encryption, hashing, salting, PKI, and TLS.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Identity & Access Management (IAM)', description: 'Authentication, authorization, RBAC, MFA, OAuth2/OIDC, and least privilege.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'OWASP Top 10 Overview', description: 'Injection, broken access control, XSS, CSRF, SSRF, and security misconfigurations.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Hardening a Linux Server Lab', description: 'Configure UFW/iptables, SSH key-only auth, fail2ban, and auditd.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'Cybersecurity Core Revision', description: 'Summarize threat models and cryptography concepts in concise study notes.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 4,
    title: 'Ethical Hacking and Penetration Testing',
    description: 'Reconnaissance, scanning, web & network exploitation, privilege escalation, and reporting.',
    target_hours: 55,
    topics: [
      { title: 'Reconnaissance & Enumeration', description: 'OSINT, Nmap scanning techniques, service/version detection, and NSE.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Web App Testing with Burp Suite', description: 'Intercepting requests, Repeater, Intruder, and testing input validation.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'SQL Injection & Authentication Flaws', description: 'Understand parameterized queries vs SQLi and test safely in OWASP Juice Shop.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Linux & Windows Privilege Escalation', description: 'SUID binaries, sudo misconfigs, cron abuse, and service permissions.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Pentest Methodology & Reporting', description: 'Write a structured vulnerability report with severity, reproduction, and remediation.', task_type: 'project', estimated_minutes: 60 },
      { title: 'Pentesting Revision', description: 'Review common attack chains and remediation controls.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 5,
    title: 'SOC and Security Monitoring',
    description: 'SIEM, log correlation, detection engineering, incident response, and threat hunting.',
    target_hours: 50,
    topics: [
      { title: 'SOC Operations & Incident Response Lifecycle', description: 'NIST SP 800-61 phases, alert triage, escalation, and containment.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'SIEM & Log Aggregation (Wazuh / ELK)', description: 'Ingesting Linux, Windows Event, and firewall logs into a SIEM.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'Detection Rules with Sigma & YARA', description: 'Write Sigma detection rules and YARA signatures for suspicious artifacts.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'MITRE ATT&CK Mapping', description: 'Map observed attacker techniques to MITRE ATT&CK tactics and mitigations.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Simulated Brute-Force & Phishing Triage', description: 'Investigate simulated alerts, extract IOCs, and document an incident timeline.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'SOC Monitoring Revision', description: 'Review Windows Event IDs, Linux auth logs, and alert triage playbooks.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 6,
    title: 'DevOps Fundamentals',
    description: 'Git workflows, CI/CD pipelines, Docker containers, reverse proxies, and infrastructure automation.',
    target_hours: 50,
    topics: [
      { title: 'Git Branching, Rebasing & PR Workflows', description: 'Clean commit history, code review practices, and resolving merge conflicts.', task_type: 'learning', estimated_minutes: 45 },
      { title: 'Docker & Containerization', description: 'Dockerfiles, multi-stage builds, volumes, networks, and Docker Compose.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'CI/CD with GitHub Actions', description: 'Build automated lint, test, and container build pipelines.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Nginx Reverse Proxy & TLS Termination', description: 'Configure Nginx for static/API routing, rate limiting, and HTTPS.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Observability: Metrics & Logs', description: 'Prometheus + Grafana basics for container and host health monitoring.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'DevOps Fundamentals Revision', description: 'Review Dockerfile best practices and CI/CD pipeline failure modes.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 7,
    title: 'Cloud and DevSecOps',
    description: 'Cloud architecture, Terraform IaC, Kubernetes basics, container security, and automated security gates.',
    target_hours: 55,
    topics: [
      { title: 'Cloud Core Services & IAM Security', description: 'Compute, VPC/networking, object storage, and least-privilege IAM policies.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Infrastructure as Code with Terraform', description: 'Provision reproducible cloud resources with state management and modules.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'Kubernetes Architecture & Workloads', description: 'Pods, Deployments, Services, Ingress, ConfigMaps, and RBAC.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'DevSecOps Pipeline Gates (SAST/DAST/SCA)', description: 'Integrate Trivy, Semgrep, and secret scanning into GitHub Actions.', task_type: 'lab', estimated_minutes: 75 },
      { title: 'Container & K8s Hardening', description: 'Non-root containers, read-only rootfs, network policies, and image signing.', task_type: 'lab', estimated_minutes: 60 },
      { title: 'Cloud & DevSecOps Revision', description: 'Review Terraform security checks and Kubernetes RBAC pitfalls.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 8,
    title: 'Practical Projects and GitHub Portfolio',
    description: 'Build 2-3 flagship end-to-end projects with clean READMEs, architecture diagrams, and tests.',
    target_hours: 60,
    topics: [
      { title: 'Project 1: Home SOC Lab with Wazuh + Automated Alerting', description: 'Deploy Wazuh/ELK in Docker, simulate attacks, and document custom detection rules.', task_type: 'project', estimated_minutes: 90 },
      { title: 'Project 2: Hardened CI/CD DevSecOps Pipeline', description: 'App + Docker + Terraform + GitHub Actions with Semgrep, Trivy, and SBOM.', task_type: 'project', estimated_minutes: 90 },
      { title: 'Project 3: Python Security Automation Tool', description: 'Publish a well-tested CLI/scanner or log analyzer on GitHub with CI.', task_type: 'project', estimated_minutes: 90 },
      { title: 'GitHub Portfolio Polish', description: 'Write clear READMEs, architecture diagrams, demo GIFs/logs, and pinned repos.', task_type: 'revision', estimated_minutes: 60 },
    ],
  },
  {
    id: 9,
    title: 'Resume and Job Preparation',
    description: 'ATS-friendly resume, LinkedIn, technical & behavioral interview prep, and targeted applications.',
    target_hours: 35,
    topics: [
      { title: 'Craft Cybersecurity / DevOps Resume', description: 'Quantify project impact, lab skills, and relevant coursework on 1 page.', task_type: 'project', estimated_minutes: 60 },
      { title: 'LinkedIn & Portfolio Alignment', description: 'Align headline, project summaries, and featured GitHub repositories.', task_type: 'learning', estimated_minutes: 45 },
      { title: 'Technical Q&A: Networking, Linux & Security', description: 'Practice explaining TCP/IP, TLS, incident response, and CI/CD out loud.', task_type: 'revision', estimated_minutes: 60 },
      { title: 'Mock Interviews & Job Applications', description: 'Run timed mock interviews and track tailored applications.', task_type: 'lab', estimated_minutes: 60 },
    ],
  },
  {
    id: 10,
    title: "Japan Master's and MEXT Scholarship Preparation",
    description: '2028 preparation for likely 2029 intake: research domain evaluation, professor outreach, proposal, and exams.',
    target_hours: 45,
    topics: [
      { title: 'Evaluate 4 Target Research Domains', description: 'Compare Cybersecurity & SOC, Cloud Security & DevSecOps, Network Security, and AI for Cybersecurity.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'Shortlist Japanese Universities & Labs', description: 'Identify 6-10 labs in Japan matching your chosen security/systems focus.', task_type: 'learning', estimated_minutes: 75 },
      { title: 'Draft Research Proposal Outline', description: 'Define problem statement, research gap, methodology, and expected contribution.', task_type: 'project', estimated_minutes: 90 },
      { title: 'Prepare Application Documents & CGPA Conversion', description: 'Organize transcripts, recommendation letters, and MEXT forms.', task_type: 'learning', estimated_minutes: 60 },
      { title: 'MEXT Written Exam & Interview Prep', description: 'Practice past English/Japanese papers and 5-minute research pitch.', task_type: 'revision', estimated_minutes: 60 },
    ],
  },
  {
    id: 11,
    title: 'Japanese Language Learning',
    description: '2027 N5 foundations, H1 2028 N4 progression, and N3 continuation if practical.',
    target_hours: 80,
    topics: [
      { title: 'Hiragana & Katakana Mastery', description: 'Read and write all 46 basic kana plus dakuten/yoon without hesitation.', task_type: 'learning', estimated_minutes: 30 },
      { title: 'JLPT N5 Core Vocabulary & Kanji (~100 Kanji)', description: 'Daily SRS flashcards and contextual reading.', task_type: 'learning', estimated_minutes: 30 },
      { title: 'JLPT N5 Grammar Foundations', description: 'Particles, verb conjugations (masu, te, nai, ta), and basic sentence patterns.', task_type: 'learning', estimated_minutes: 30 },
      { title: 'JLPT N4 Grammar & Listening Practice', description: 'Potential, passive, causative, conditionals, and native audio shadowing.', task_type: 'lab', estimated_minutes: 30 },
      { title: 'JLPT Mock Test & Review', description: 'Timed N5/N4 practice test and weak-point review.', task_type: 'revision', estimated_minutes: 45 },
    ],
  },
  {
    id: 12,
    title: 'English Communication and Interview Preparation',
    description: 'Clear technical articulation, research presentation, and structured behavioral communication.',
    target_hours: 25,
    topics: [
      { title: 'STAR Method Behavioral Stories', description: 'Prepare 5 concise stories covering teamwork, debugging, ownership, and failure.', task_type: 'learning', estimated_minutes: 45 },
      { title: 'Technical Architecture Walkthroughs', description: 'Practice explaining your SOC and DevSecOps projects clearly in 3 minutes.', task_type: 'lab', estimated_minutes: 45 },
      { title: 'Academic Research Pitch (MEXT)', description: 'Explain why Japan, why this lab, and why your research topic matters.', task_type: 'lab', estimated_minutes: 45 },
      { title: 'Pronunciation, Pacing & Clarity Review', description: 'Record a 5-minute mock answer and review filler words and structure.', task_type: 'revision', estimated_minutes: 30 },
    ],
  },
];

export function seedRoadmapIfNeeded() {
  const countRow = db.prepare('SELECT COUNT(*) as c FROM roadmap_phases').get() as { c: number };
  if (countRow.c > 0) return;

  const insertPhase = db.prepare(
    'INSERT INTO roadmap_phases (id, order_index, title, description, target_hours) VALUES (?, ?, ?, ?, ?)'
  );
  const insertTopic = db.prepare(
    'INSERT INTO roadmap_topics (phase_id, order_index, title, description, task_type, estimated_minutes) VALUES (?, ?, ?, ?, ?, ?)'
  );

  for (const phase of ROADMAP_SEED) {
    insertPhase.run(phase.id, phase.id, phase.title, phase.description, phase.target_hours);
    phase.topics.forEach((topic, idx) => {
      insertTopic.run(phase.id, idx + 1, topic.title, topic.description, topic.task_type, topic.estimated_minutes);
    });
  }
}

export function initializeUserDefaults(userId: number) {
  db.prepare('INSERT OR IGNORE INTO settings (user_id) VALUES (?)').run(userId);
  db.prepare('INSERT OR IGNORE INTO mext_academics (user_id) VALUES (?)').run(userId);
  db.prepare('INSERT OR IGNORE INTO japanese_progress (user_id) VALUES (?)').run(userId);

  const existingDomains = db.prepare('SELECT COUNT(*) as c FROM mext_domains WHERE user_id = ?').get(userId) as { c: number };
  if (existingDomains.c === 0) {
    const insertDomain = db.prepare(
      'INSERT INTO mext_domains (user_id, name, interest_score, feasibility_score, research_potential_score, lab_availability_score, pros, cons, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertDomain.run(
      userId,
      'Cybersecurity and SOC',
      4,
      4,
      4,
      4,
      'Direct alignment with SOC lab projects, strong industry demand in Japan & globally.',
      'Some labs focus more on theoretical cryptography than applied SOC operations.',
      'Evaluate labs working on intrusion detection, SIEM analytics, and incident response.'
    );
    insertDomain.run(
      userId,
      'Cloud Security and DevSecOps',
      4,
      4,
      4,
      3,
      'Bridges DevOps engineering and security; strong job-market fallback.',
      'Fewer dedicated university labs compared to network security or AI security.',
      'Look for systems, distributed computing, and software engineering labs.'
    );
    insertDomain.run(
      userId,
      'Network Security',
      3,
      4,
      4,
      5,
      'Very well represented across Japanese national universities (e.g., WIDE, NICT collaborations).',
      'Can be hardware/protocol heavy depending on the lab.',
      'Strong overlap with Linux, packet analysis, and IoT/5G security.'
    );
    insertDomain.run(
      userId,
      'AI for Cybersecurity',
      4,
      3,
      5,
      5,
      'High publication potential, strong MEXT research appeal, many active Japanese labs.',
      'Requires solid ML/math background and clean datasets for credible experiments.',
      'Consider anomaly detection in logs/network traffic or LLM-assisted threat triage.'
    );
  }

  const existingChecklist = db.prepare('SELECT COUNT(*) as c FROM mext_checklist WHERE user_id = ?').get(userId) as { c: number };
  if (existingChecklist.c === 0) {
    const insertItem = db.prepare(
      'INSERT INTO mext_checklist (user_id, category, title, due_date, date_confirmed, completed, notes) VALUES (?, ?, ?, ?, ?, 0, ?)'
    );
    const items: Array<[string, string, string, string]> = [
      ['Research & Outreach', 'Finalize primary research domain evaluation', '2028-01-31', 'Target milestone for 2029 intake prep (unconfirmed)'],
      ['Research & Outreach', 'Shortlist 8-10 Japanese universities and professors', '2028-02-28', 'Check English-taught programs and lab publications (unconfirmed)'],
      ['Documents', 'Request official academic transcripts & CGPA conversion', '2028-03-15', 'Verify embassy vs university track requirements (unconfirmed)'],
      ['Proposal', 'Complete first full draft of MEXT Research Proposal', '2028-03-31', 'Align with shortlisted professors (unconfirmed)'],
      ['Documents', 'Secure 2 academic recommendation letters', '2028-04-15', 'Use official MEXT format when released (unconfirmed)'],
      ['Application', 'Submit MEXT Embassy / University Track Application', '2028-05-15', 'Typical embassy deadline window — confirm exact date on embassy site (unconfirmed)'],
      ['Exams & Interview', 'MEXT Written Exam (English / Japanese)', '2028-06-20', 'Practice past MEXT papers; exact date varies by country (unconfirmed)'],
      ['Exams & Interview', 'MEXT Embassy Interview & Research Pitch', '2028-07-15', 'Prepare 5-min pitch + Q&A (unconfirmed)'],
      ['University Placement', 'Request Letter of Provisional Acceptance (LoPA)', '2028-08-20', 'Contact target professors immediately after primary screening (unconfirmed)'],
    ];
    for (const [cat, title, due, notes] of items) {
      insertItem.run(userId, cat, title, due, 0, notes);
    }
  }

  const existingSkills = db.prepare('SELECT COUNT(*) as c FROM japanese_skills WHERE user_id = ?').get(userId) as { c: number };
  if (existingSkills.c === 0) {
    const insertSkill = db.prepare(
      'INSERT INTO japanese_skills (user_id, skill, level, topic, completed, notes) VALUES (?, ?, ?, ?, 0, ?)'
    );
    const skills: Array<[string, string, string, string]> = [
      ['hiragana_katakana', 'N5', 'Hiragana 46 basic + dakuten + combinations', '2027 N5 foundation'],
      ['hiragana_katakana', 'N5', 'Katakana 46 basic + loanword reading', '2027 N5 foundation'],
      ['vocabulary', 'N5', 'Core 800 N5 vocabulary & 100 basic Kanji', '2027 N5 foundation'],
      ['grammar', 'N5', 'Particles (wa, ga, wo, ni, de, he) & verb forms', '2027 N5 foundation'],
      ['listening', 'N5', 'Slow daily conversations & numbers/time', '2027 N5 foundation'],
      ['reading', 'N5', 'Short kana/simple kanji passages', '2027 N5 foundation'],
      ['speaking', 'N5', 'Self-introduction & basic daily phrases', '2027 N5 foundation'],
      ['vocabulary', 'N4', 'N4 1,500 cumulative vocab & 300 Kanji', 'H1 2028 N4 target'],
      ['grammar', 'N4', 'Potential, passive, causative, conditionals, keigo basics', 'H1 2028 N4 target'],
      ['listening', 'N4', 'Natural-speed N4 listening comprehension', 'H1 2028 N4 target'],
      ['reading', 'N4', 'Short emails, notices, and everyday articles', 'H1 2028 N4 target'],
      ['jlpt_practice', 'N4', 'Full timed N4 mock exam', 'H1 2028 N4 target'],
      ['grammar', 'N3', 'N3 intermediate grammar & reading bridges', 'Late 2028+ if practical'],
    ];
    for (const [skill, level, topic, notes] of skills) {
      insertSkill.run(userId, skill, level, topic, notes);
    }
  }
}

initSchema();
seedRoadmapIfNeeded();
