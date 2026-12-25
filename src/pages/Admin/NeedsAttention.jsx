import NeedsAttentionPanel from "../../components/Admin/Insights/NeedsAttentionPanel";
import AdminPage from "../../components/layouts/AdminPage";

const NeedsAttention = () => (
  <AdminPage
    title="Needs Attention"
    description="Students with academic or mentoring concerns, most serious first."
  >
    <NeedsAttentionPanel />
  </AdminPage>
);

export default NeedsAttention;
