import { Navigate, Outlet } from 'react-router-dom';

const ProtectedRoute = ({ allowedRoles, allowUnverified = false, allowIncomplete = false }) => {
    const userString = localStorage.getItem('user');
    const user = userString ? JSON.parse(userString) : null;

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (!allowUnverified && user.isVerified === false) {
        return <Navigate to="/verify-email" replace />;
    }

    if (!allowIncomplete && user.isVerified !== false && user.isProfileComplete === false) {
        return <Navigate to="/complete-profile" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
};

export default ProtectedRoute;
