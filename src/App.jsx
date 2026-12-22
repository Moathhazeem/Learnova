/**
 * @file App.jsx
 * @description Root router and layout wrapper for Learnova.
 * Defines canonical public, student, instructor, and settings routes while
 * preserving backward-compatible legacy paths and auth layout switching.
 */

import './App.css';
import Header from './Header';
import Footer from './Footer';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

// Unified Home (auth dashboard vs unauthenticated hero)
import HomeEntry from './HomeEntry';
import Home from './Home';
import LandingPage from './LandingPage';

// Authentication & Account Recovery Components
import SignUp from './sign_page/Sign_up';
import LogIn from './sign_page/Log_in';
import ForgotPassword from './sign_page/Forgot_pas';
import CheckEmail from './sign_page/Check_email';
import VerificationCode from './sign_page/Verification_Code';
import CreateNewPas from './sign_page/Create_new_pas';

// User Settings Components
import Profile from './Setting/Profile';
import Security from './Setting/Security';
import Preferences from './Setting/Preferences';
import Privacy from './Setting/Privacy';
import Notification from './Setting/Notification';
import Payment from './Setting/Payment';

// Profile & Learning Management Pages
import MyLearning from './PageProfile/My Learning';
import Explore from './PageProfile/Explore';

// Courses, Instructors & Support Pages
import Course from './courses/Course';
import Teacher from './courses/Teacher';
import Contact_us from './courses/Contact_us';
import FAQ from './courses/FAQ';
import AboutUs from './courses/About_us';
import Payment_pay from './courses/Payment_pay';
import Communication from './courses/Communication';
import Save from './courses/Save';
import Course_start from './courses/Course_start';

// Shared Route Shells
import InstructorPortal from './pages/InstructorPortal';
import NotFound from './pages/NotFound';

const AUTH_LAYOUT_ROUTES = [
  '/login',
  '/register',
  '/forgot-password',
  '/log_in',
  '/sign_up',
  '/forgot_pas',
  '/check_email',
  '/verification_code',
  '/create_new_pas',
];

function Layout({ children }) {
  const location = useLocation();
  const pathname = location.pathname.toLowerCase();
  const hideHeaderFooter = AUTH_LAYOUT_ROUTES.includes(pathname);

  return (
    <>
      {!hideHeaderFooter && <Header />}
      <main>{children}</main>
      {!hideHeaderFooter && <Footer />}
    </>
  );
}

function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          {/* ── Public Routes ──────────────────────────────────────── */}
          <Route path="/" element={<HomeEntry />} />
          <Route path="/login" element={<LogIn />} />
          <Route path="/register" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/courses/:courseId" element={<Course />} />
          <Route path="/instructors/:instructorId" element={<Teacher />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/contact" element={<Contact_us />} />
          <Route path="/faq" element={<FAQ />} />

          {/* ── Student Routes (Authenticated) ─────────────────────── */}
          <Route path="/my-learning" element={<ProtectedRoute><MyLearning /></ProtectedRoute>} />
          <Route path="/saved-courses" element={<ProtectedRoute><Save /></ProtectedRoute>} />
          <Route path="/checkout" element={<ProtectedRoute><Payment_pay /></ProtectedRoute>} />
          <Route path="/communication" element={<ProtectedRoute><Communication /></ProtectedRoute>} />
          <Route path="/learn/:courseId/:lessonId" element={<ProtectedRoute><Course_start /></ProtectedRoute>} />
          <Route path="/learn/:courseId" element={<ProtectedRoute><Course_start /></ProtectedRoute>} />

          {/* ── Instructor Routes (Role: instructor) ───────────────── */}
          <Route
            path="/teacher/dashboard"
            element={
              <ProtectedRoute allowedRoles={['instructor']}>
                <InstructorPortal section="Dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/courses"
            element={
              <ProtectedRoute allowedRoles={['instructor']}>
                <InstructorPortal section="Courses" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/students"
            element={
              <ProtectedRoute allowedRoles={['instructor']}>
                <InstructorPortal section="Students" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/assignments"
            element={
              <ProtectedRoute allowedRoles={['instructor']}>
                <InstructorPortal section="Assignments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/teacher/messages"
            element={
              <ProtectedRoute allowedRoles={['instructor']}>
                <InstructorPortal section="Messages" />
              </ProtectedRoute>
            }
          />

          {/* ── Settings Routes (Authenticated) ────────────────────── */}
          <Route path="/settings/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/settings/preferences" element={<ProtectedRoute><Preferences /></ProtectedRoute>} />
          <Route path="/settings/security" element={<ProtectedRoute><Security /></ProtectedRoute>} />
          <Route path="/settings/privacy" element={<ProtectedRoute><Privacy /></ProtectedRoute>} />
          <Route path="/settings/notifications" element={<ProtectedRoute><Notification /></ProtectedRoute>} />
          <Route path="/settings/payment" element={<ProtectedRoute><Payment /></ProtectedRoute>} />

          {/* ── Legacy Backward-Compatible Routes ──────────────────── */}
          <Route path="/LandingPage" element={<LandingPage />} />
          <Route path="/Home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/log_in" element={<LogIn />} />
          <Route path="/sign_up" element={<SignUp />} />
          <Route path="/Forgot_pas" element={<ForgotPassword />} />
          <Route path="/check_email" element={<CheckEmail />} />
          <Route path="/Verification_Code" element={<VerificationCode />} />
          <Route path="/Create_new_pas" element={<CreateNewPas />} />
          <Route path="/Explore" element={<Explore />} />
          <Route path="/Explore/Course" element={<Course />} />
          <Route path="/Teacher" element={<Teacher />} />
          <Route path="/Teacher/Course" element={<Course />} />
          <Route path="/Contact_us" element={<Contact_us />} />
          <Route path="/About_us" element={<AboutUs />} />
          <Route path="/FAQ" element={<FAQ />} />
          <Route path="/Setting/Profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/Setting/Security" element={<ProtectedRoute><Security /></ProtectedRoute>} />
          <Route path="/Setting/Preferences" element={<ProtectedRoute><Preferences /></ProtectedRoute>} />
          <Route path="/Setting/Privacy" element={<ProtectedRoute><Privacy /></ProtectedRoute>} />
          <Route path="/Setting/Notification" element={<ProtectedRoute><Notification /></ProtectedRoute>} />
          <Route path="/Setting/Payment" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
          <Route path="/My Learning" element={<ProtectedRoute><MyLearning /></ProtectedRoute>} />
          <Route path="/Payment_pay" element={<ProtectedRoute><Payment_pay /></ProtectedRoute>} />
          <Route path="/payment_pay" element={<ProtectedRoute><Payment_pay /></ProtectedRoute>} />
          <Route path="/Communication" element={<ProtectedRoute><Communication /></ProtectedRoute>} />
          <Route path="/Save" element={<ProtectedRoute><Save /></ProtectedRoute>} />
          <Route path="/Course_start" element={<ProtectedRoute><Course_start /></ProtectedRoute>} />

          {/* ── Fallback 404 Route ─────────────────────────────────── */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </Router>
  );
}

export default App;
