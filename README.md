# 🚀 NEXUS AI – Unified Employee Service Application

### An AI-powered Enterprise Workplace Management Platform

NEXUS AI is a unified employee workplace platform designed to simplify organizational operations by bringing employee self-service, HR management, payroll access, IT helpdesk, biometric authentication, and AI-powered automation into one centralized application.

The platform combines full-stack development, machine learning, intelligent assistance, and real-time communication to improve employee experience and streamline workplace operations.

---

## 🌐 Live Demo & Project Links

- **Live Application:** https://unified-employee-service-applicatio.vercel.app
- **GitHub Repository:** https://github.com/lithik-raj/Unified_employee_service_application
- **Developer Portfolio:** https://lithik-raj.github.io/

---

## ✨ Key Features & Modules

### 👨‍💼 1. Employee Self-Service Portal
- Personalized employee dashboard.
- Employee profile and department information.
- Attendance and workplace activity overview.
- Company announcements and notifications.

### 🏢 2. HR Management System
- Apply for leave and track leave status.
- View leave balances and request history.
- Employee directory and records management.
- HR administration and approval workflows.

### 💰 3. Payroll & Payslip Management
- Employee payslip access.
- Payroll-related information and employee records.
- Centralized employee payroll interface.

### 🎫 4. IT Helpdesk & Ticket Management
- Raise IT support tickets.
- Submit technical issues and service requests.
- Track ticket status and updates.
- AI-assisted ticket categorization and prioritization.

### 🤖 5. AI-Powered Workplace Copilot
- Natural-language interaction for employee queries.
- Intent recognition for HR and IT operations.
- Assistance with ticket creation and application navigation.
- Configurable OpenAI GPT integration with local intent-matching fallback.

### 🔐 6. Biometric Authentication
- Face recognition using face-api.js.
- Facial feature extraction and matching.
- Blink-based liveness detection.
- WebAuthn authentication support.

### 🎙️ 7. Voice Assistant
- Voice-controlled application navigation.
- Hands-free access to supported workplace functions.
- Browser Web Speech API integration.

### 🧠 8. Built-in ML Services Suite & Analytics (`/ml-services`)
- **Employee Burnout Risk Advisor:** Random Forest-calibrated workload scoring with interactive factor impact breakdown, counterfactual `what_if_simulation`, and a 4-step operational mitigation action plan.
- **5-Class Support Ticket Classifier:** TF-IDF + Multinomial Naive Bayes classification across **IT, HR, Finance, Operations, and Security** with probability distribution, priority & SLA routing, first-response draft, and triage checklist (also wired directly into IT Helpdesk).
- **Security Anomaly & Exfiltration Detector:** Isolation Forest baseline auditing across failed logins, data egress, after-hours access, and unusual IPs with organizational threshold comparison and SOC remediation checklist.
- **Department Analytics Overview:** Live department-level burnout risk summary and direct simulation handoff.
- **Zero-Dependency Serverless + In-App Execution:** Runs live on Vercel via `/api/ml/*` serverless handlers with an automatic in-browser calibrated ML engine fallback (and optional FastAPI upstream forwarding via `ML_SERVICE_URL`).

### 🔑 Quick-Fill Sign-In Credentials (`/login`)
The sign-in screen includes 1-click **Quick-Fill** demo credential buttons that populate Email & Password and work across both live `/api/auth/login` (Express/Vercel serverless) and built-in demo session fallback:

| Profile | Role | Email | Password |
|---|---|---|---|
| **Employee** | `Employee` | `john@nexus.ai` | `Pass@123` |
| **HR Manager** | `hr` | `priya@nexus.ai` | `Pass@123` |
| **IT Admin** | `admin` | `admin@nexus.ai` | `Admin@123` |

### 🛡️ 9. Admin Dashboard
- Centralized employee management.
- HR and IT operational monitoring.
- System activity and anomaly insights.
- Administrative access controls.

### ⚡ 10. Real-Time Communication
- Socket.IO integration.
- Real-time notifications and updates.
- Live workplace communication events.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3 |
| Backend | Node.js, Express.js |
| AI/ML Services | Python, FastAPI, Scikit-learn |
| Machine Learning | Random Forest, Naive Bayes, Isolation Forest, TF-IDF |
| Computer Vision | TensorFlow, face-api.js, ResNet-34 feature embeddings |
| Database | MongoDB, Mongoose |
| Authentication | JWT, WebAuthn |
| Real-Time Communication | Socket.IO |
| Browser APIs | Web Speech API |
| Deployment | Vercel |
| DevOps | Docker, Docker Compose |
| Version Control | Git, GitHub |

---

## 🏗️ System Architecture

The application follows a modular architecture:

1. **Presentation Layer:** React-based employee and admin interfaces.
2. **Backend Layer:** Node.js and Express APIs for authentication, HR, employee services, and IT operations.
3. **AI/ML Layer:** Built-in calibrated Node.js/Browser ML engine (`/api/ml/*`, `src/services/mlEngine.js`, `backend/utils/mlEngine.js`) with optional Python/FastAPI (`ml-services/`) upstream forwarding via `ML_SERVICE_URL`.
4. **Data Layer:** MongoDB for application data storage.
5. **Communication Layer:** Socket.IO for real-time updates and notifications.

---

## 🐳 Docker Deployment

Run the containerized services using:

```bash
docker-compose up --build
```

---

## ☁️ Deployment

The frontend application is deployed on Vercel.

**Live URL:**  
https://unified-employee-service-applicatio.vercel.app

---

## 🎯 Project Objective

The objective of NEXUS AI is to reduce workplace application fragmentation by combining employee services, HR workflows, IT support, intelligent assistance, and predictive analytics into one unified digital workplace.

The project demonstrates the practical integration of Artificial Intelligence, Machine Learning, Computer Vision, backend engineering, and full-stack application development.

---

## 👨‍💻 Author

**Lithik Raj B G**

- GitHub: https://github.com/lithik-raj
- Portfolio: https://lithik-raj.github.io

---

⭐ If you find this project interesting, consider starring the repository!

**Built with a focus on AI-powered enterprise automation and intelligent workplace experiences.**
