import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { login } from "../../api/auth.api";
import logo from "../../assets/logo.png";
import illustration from "../../assets/login-illustration.webp";
import LeftCard from "../../components/auth/LeftCard";
import FeatureStrip from "../../components/auth/FeatureStrip";
import LoginCard from "../../components/auth/RightPanel/LoginCard";

const Login = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleLogin = async (data) => {
    try {
      setLoading(true);
      const response = await login(
        data.email,
        data.password,
        Boolean(data.rememberMe)
      );
      const { user } = response.data;

      switch (user.role) {
        case "ADMIN":
        case "SYSTEM_ADMIN":
          navigate("/admin/dashboard", { replace: true });
          break;
        case "MENTOR":
          navigate(user.mustChangePassword ? "/change-password" : "/mentor/dashboard", { replace: true });
          break;
        case "STUDENT":
          navigate(user.mustChangePassword ? "/change-password" : "/student/dashboard", { replace: true });
          break;
        default:
          navigate("/", { replace: true });
      }
    } catch (error) {
      console.error("Login error:", error);
      alert(error.response?.data?.message || "Unable to login. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] max-[640px]:relative max-[640px]:overflow-hidden max-[640px]:bg-[#F2F6FF] min-[641px]:grid min-[641px]:grid-cols-2 lg:grid-cols-[56%_44%]">
      {/* Soft curved background accents for mobile. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden min-[641px]:hidden">
        <div className="absolute -left-[20%] -top-[15%] h-[38vh] w-[145%] -rotate-[13deg] rounded-[48%] bg-gradient-to-br from-[#C8DCFF] via-[#E8F0FF] to-transparent" />
        <div className="absolute -bottom-[19%] -left-[20%] h-[32vh] w-[145%] -rotate-[13deg] rounded-[48%] bg-gradient-to-tr from-[#D4E3FF] via-[#EAF1FF] to-transparent" />
      </div>

      {/* Mobile design: logo above the login card. */}
      <section className="relative z-10 flex min-h-screen flex-col items-center px-4 pb-8 pt-[12vh] min-[641px]:hidden">
        <img
          src={logo}
          alt="CHRIST University, Bangalore"
          draggable={false}
          className="mb-10 h-auto w-[min(78vw,330px)] select-none object-contain"
        />
        <div className="w-full max-w-[520px]">
          <LoginCard onLogin={handleLogin} loading={loading} mobile />
        </div>
      </section>

      {/* Tablet reference layout: artwork and features on the left, logo and form on the right. */}
      <section className="relative hidden min-h-screen flex-col overflow-hidden bg-[#E8F0FF] min-[641px]:flex lg:hidden">
        <div
          role="img"
          aria-label="Mentor–Mentee Management System: connect, collaborate, and grow together"
          className="min-h-0 flex-1 bg-[#E8F0FF] bg-[position:center_top] bg-no-repeat"
          style={{
            backgroundImage: `url(${illustration})`,
            backgroundSize: "100% auto",
          }}
        />
        <div className="px-2 pb-4">
          <FeatureStrip tablet />
        </div>
      </section>
      <section className="relative hidden min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#F1F5FF] via-white to-[#EAF1FF] px-4 py-8 min-[641px]:flex lg:hidden">
        <img
          src={logo}
          alt="CHRIST University, Bangalore"
          draggable={false}
          className="mb-6 h-auto w-[min(72%,300px)] select-none object-contain"
        />
        <div className="w-full max-w-[448px]">
          <LoginCard onLogin={handleLogin} loading={loading} />
        </div>
      </section>

      {/* Existing desktop design. */}
      <section className="relative z-10 hidden min-h-screen flex-col bg-[#EEF5FF] lg:flex">
        <div className="min-h-0 flex-1">
          <LeftCard />
        </div>
        <FeatureStrip />
      </section>
      <section className="relative hidden min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-white to-blue-50 px-6 py-8 lg:flex">
        <LoginCard onLogin={handleLogin} loading={loading} />
      </section>
    </main>
  );
};

export default Login;