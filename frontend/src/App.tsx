import { Route, Routes } from "react-router-dom";

import { Layout } from "./components/Layout";
import { Categories } from "./pages/Categories";
import { Chat } from "./pages/Chat";
import { Dashboards } from "./pages/Dashboards";
import { Expenses } from "./pages/Expenses";
import { Overview } from "./pages/Overview";
import { Settings } from "./pages/Settings";
import { Upload } from "./pages/Upload";
import { ViewDetail } from "./pages/ViewDetail";
import { Views } from "./pages/Views";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Overview />} />
        <Route path="/upload" element={<Upload />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/dashboards" element={<Dashboards />} />
        <Route path="/views" element={<Views />} />
        <Route path="/views/:id" element={<ViewDetail />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
