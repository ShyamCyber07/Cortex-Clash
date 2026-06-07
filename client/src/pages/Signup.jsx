import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Mail, Lock, LogIn, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AuthWrapper, Container, Box, Form, Title, Subtitle,
  FieldLabel, InputWrapper, Input, PrimaryButton,
  Divider, GoogleButton, Footer, ErrorBox, GoogleIcon, PasswordInput
} from '../components/AuthForm';

const Signup = () => {
  const [formData, setFormData] = useState({
    username: '', email: '', password: '', inviteCode: ''
  });
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { user, login } = useAuth();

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

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        username: formData.username,
        email: formData.email.toLowerCase(),
        password: formData.password,
      };
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.ok) {
        if (formData.inviteCode) {
          try {
            const joinRes = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/teams/join`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${data.token}`,
              },
              body: JSON.stringify({ inviteCode: formData.inviteCode.trim() }),
            });
            if (!joinRes.ok) {
              const joinData = await joinRes.json();
              console.error('Failed to join team:', joinData.message);
            }
          } catch (err) {
            console.error('Server error when joining team:', err);
          }
        }
        login(data, data.token);
        if (data.isVerified === false) {
          navigate('/verify-email');
        } else if (data.isProfileComplete === false) {
          navigate('/complete-profile');
        } else {
          navigate('/dashboard');
        }
      } else {
        setError(data.message || 'Signup failed');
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
            <Title>Join the Ranks</Title>
            <Subtitle>Create your profile and start your journey.</Subtitle>

            {error && <ErrorBox>{error}</ErrorBox>}

            <Form onSubmit={handleSubmit}>
              <div>
                <FieldLabel>Username</FieldLabel>
                <InputWrapper>
                  <User />
                  <Input
                    name="username"
                    type="text"
                    placeholder="PlayerOne"
                    value={formData.username}
                    onChange={handleChange}
                    required
                  />
                </InputWrapper>
              </div>

              <div>
                <FieldLabel>Email Address</FieldLabel>
                <InputWrapper>
                  <Mail />
                  <Input
                    name="email"
                    type="email"
                    placeholder="player@cortexclash.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </InputWrapper>
              </div>

              <div>
                <FieldLabel>Password</FieldLabel>
                <PasswordInput
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <FieldLabel>Team Invite Code (Optional)</FieldLabel>
                <InputWrapper>
                  <Users />
                  <Input
                    name="inviteCode"
                    type="text"
                    placeholder="CC-XXXX"
                    value={formData.inviteCode}
                    onChange={handleChange}
                  />
                </InputWrapper>
              </div>

              <PrimaryButton type="submit">
                <LogIn size={18} /> Sign Up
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
              Already have an account?{' '}
              <Link to="/login">Log In</Link>
            </Footer>
          </Box>
        </Container>
      </motion.div>
    </AuthWrapper>
  );
};

export default Signup;
