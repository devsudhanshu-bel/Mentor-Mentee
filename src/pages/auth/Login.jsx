import React, { useState } from "react";
import "../../components/auth/auth-responsive.css";
import { useNavigate } from "react-router-dom";

import { login } from "../../api/auth.api";
import logo from "../../assets/logo.png";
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
        case "DEAN":
        case "ASSISTANT_DIRECTOR":
        case "DIRECTOR":
          navigate(user.mustChangePassword ? "/change-password" : "/nfa", { replace: true });
          break;
        default:
          navigate("/", { replace: true });
      }
    } catch (error) {
      alert(error.response?.data?.message || "Unable to login. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main data-auth-login className="min-h-screen bg-[#F8FAFC] relative bg-[#F2F6FF] lg:grid lg:grid-cols-[56%_44%]">
      {/* Soft curved background accents for mobile. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden lg:hidden">
        <div className="absolute -left-[20%] -top-[15%] h-[38vh] w-[145%] -rotate-[13deg] rounded-[48%] bg-gradient-to-br from-[#C8DCFF] via-[#E8F0FF] to-transparent" />
        <div className="absolute -bottom-[19%] -left-[20%] h-[32vh] w-[145%] -rotate-[13deg] rounded-[48%] bg-gradient-to-tr from-[#D4E3FF] via-[#EAF1FF] to-transparent" />
      </div>

      {/* Mobile design: logo above the login card. */}
      <section data-auth-mobile className="relative z-10 flex min-h-screen flex-col items-center px-4 pb-8 pt-[clamp(16px,5vh,48px)] lg:hidden">
        <img
          src={logo}
          alt="CHRIST University, Bangalore"
          draggable={false}
          className="mb-5 h-auto w-[min(72vw,280px)] select-none object-contain"
        />
        <div className="w-full max-w-[520px]">
          <LoginCard onLogin={handleLogin} loading={loading} mobile />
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
