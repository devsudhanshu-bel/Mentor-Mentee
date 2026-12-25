import AdminHeader from "./AdminHeader";
import AdminSidebar from "./AdminSidebar";

// Standard admin page: sidebar, header, then a title with optional actions.
const AdminPage = ({ title, description, actions = null, children }) => (
  <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
    <AdminSidebar />
    <div className="ml-0 min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100%-290px)]">
      <AdminHeader />
      <main className="min-w-0 space-y-4 p-3 sm:space-y-5 sm:p-4 lg:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
          {actions}
        </div>
        {children}
      </main>
    </div>
  </div>
);

export default AdminPage;
