# PlugPlay MCP

PlugPlay MCP is a robust management platform for **Model Context Protocol (MCP)** servers and tools. it provides a unified gateway to connect your AI models with external tools, APIs, and services through a secure and scalable architecture.

## 🚀 Features

- **MCP Server Management**: Register, update, and manage multiple MCP servers from a single dashboard.
- **Tool Registry**: Import and organize tools via OpenAPI specifications or manual configuration.
- **Secure Execution**: Execute tools with built-in schema validation and secure API key management.
- **Authentication**: Integrated Google OAuth2 and password-based authentication.
- **External API Integration**: Seamlessly connect to external REST APIs and map them to MCP tools.
- **Logging & Monitoring**: Comprehensive execution logs for debugging and auditing.

## 🛠️ Architecture

- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL
- **Frontend**: HTML5, Vanilla CSS, JavaScript
- **Security**: AES-256-GCM encryption for sensitive keys, JWT-based sessions.

## 🏁 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- [PostgreSQL](https://www.postgresql.org/)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/siddhartha1310/PlugPlayMcp.git
   cd PlugPlayMcp
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Environment Setup**:
   Create a `.env` file in the root directory based on `.env.example`:
   ```env
   DATABASE_URL=postgresql://user:password@localhost:5432/plugplay_mcp
   GOOGLE_CLIENT_ID=your_google_client_id
   JWT_SECRET=your_jwt_secret
   ENCRYPTION_KEY=your_32_byte_hex_encryption_key
   PORT=3000
   ```

4. **Database Migrations**:
   The application handles migrations automatically on startup, or you can run:
   ```bash
   npm run dev
   ```

### Running the Application

- **Development Mode**:
  ```bash
  npm run dev
  ```
- **Build & Production**:
  ```bash
  npm run build
  npm start
  ```

## 📄 License

This project is licensed under the ISC License.
