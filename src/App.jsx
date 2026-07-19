import { useState } from "react";
import { isLoggedIn } from "./lib/localAuth";
import LoginScreen from "./components/LoginScreen";
import ClientProcessPicker from "./components/ClientProcessPicker";
import ProcessDashboard from "./components/ProcessDashboard";

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isLoggedIn());
  const [activeProcessId, setActiveProcessId] = useState(null);

  if (!loggedIn) {
    return <LoginScreen onSuccess={() => setLoggedIn(true)} />;
  }

  if (!activeProcessId) {
    return (
      <ClientProcessPicker
        onProcessSelected={setActiveProcessId}
        onLogout={() => setLoggedIn(false)}
      />
    );
  }

  return <ProcessDashboard processId={activeProcessId} onBack={() => setActiveProcessId(null)} />;
}
// build 1784486557
