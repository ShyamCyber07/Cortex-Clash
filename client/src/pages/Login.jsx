import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AuthWrapper, Container, Box, Form, Title, Subtitle,
  FieldLabel, InputWrapper, Input, PrimaryButton,
  Divider, GoogleButton, Footer, ErrorBox, GoogleIcon, PasswordInput
} from '../components/AuthForm';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { user, login } = useAuth();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (user) {
      if (user.isVerified === false) {
        navigate('/verify-email');
      } else if (user.isProfileComplete === false) {
        navigate('/complete-profile');
      } else {
        navigate('/dashboard');
      }
    }
  }, [user, navigate]);

  // Show error if Google auth failed
  useEffect(() => {
    if (searchParams.get('error') === 'google') {
      setError('Google sign-in failed. Please try again.');
    }
  }, [searchParams]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase(), password }),
      });
      const data = await response.json();
      if (response.ok) {
        login(data, data.token);
        if (data.isVerified === false) {
          navigate('/verify-email');
        } else if (data.isProfileComplete === false) {
          navigate('/complete-profile');
        } else {
          navigate('/dashboard');
        }
      } else {
        setError(data.message || 'Login failed');
      }
    } catch {
      setError('Failed to connect to server');
    }
  };

  return (
    <AuthWrapper>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <Container>
          <Box>
            <Title>Welcome Back</Title>
            <Subtitle>Enter your credentials to access the arena.</Subtitle>

            {error && <ErrorBox>{error}</ErrorBox>}

            <Form onSubmit={handleLogin}>
              <div>
                <FieldLabel>Email Address</FieldLabel>
                <InputWrapper>
                  <Mail />
                  <Input
                    type="email"
                    placeholder="player@cortexclash.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </InputWrapper>
              </div>

              <div>
                <FieldLabel>Password</FieldLabel>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#94a3b8', cursor: 'pointer' }}>
                  <input type="checkbox" style={{ accentColor: '#6366f1' }} />
                  Remember me
                </label>
                <Link to="/forgot-password" style={{ color: '#818cf8', textDecoration: 'none', fontWeight: 600 }}>
                  Forgot Password?
                </Link>
              </div>

              <PrimaryButton type="submit">
                <LogIn size={18} /> Sign In
              </PrimaryButton>

              <Divider>Or</Divider>

              <GoogleButton
                type="button"
                onClick={() => window.location.href = 'https://cortex-clash.onrender.com/api/v1/auth/google'}
              >
                <GoogleIcon />
                Continue with Google
              </GoogleButton>
            </Form>

            <Footer style={{ marginTop: '20px' }}>
              Don't have an account?{' '}
              <Link to="/signup">Register Free</Link>
            </Footer>
          </Box>
        </Container>
      </motion.div>
    </AuthWrapper>
  );
};

export default Login;
