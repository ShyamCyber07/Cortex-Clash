import React from 'react';
import styled, { keyframes } from 'styled-components';
import { Lock, Eye, EyeOff } from 'lucide-react';

const spin = keyframes`
  100% { transform: rotate(360deg); }
`;

export const AuthWrapper = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-top: 80px;
  background: #0f172a;
  background-image:
    radial-gradient(at 0% 0%, rgba(99, 102, 241, 0.15) 0px, transparent 50%),
    radial-gradient(at 100% 0%, rgba(236, 72, 153, 0.15) 0px, transparent 50%);
`;

export const Container = styled.div`
  --form-width: 380px;
  --box-color: #1e293b;
  --input-color: #0f172a;
  --border-color: rgba(255, 255, 255, 0.08);

  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;
  overflow: hidden;
  background: var(--box-color);
  border-radius: 24px;
  width: calc(var(--form-width) + 1px);
  z-index: 8;
  box-shadow:
    0 4px 8px rgba(0, 0, 0, 0.4),
    0 8px 32px rgba(0, 0, 0, 0.4),
    0 0 0 1px var(--border-color);

  &::before {
    content: "";
    position: absolute;
    inset: -60px;
    z-index: -2;
    background: conic-gradient(
      from 45deg,
      transparent 70%,
      rgba(99, 102, 241, 0.6),
      rgba(139, 92, 246, 0.6),
      transparent 100%
    );
    animation: ${spin} 5s linear infinite;
  }
`;

export const Box = styled.div`
  background: #1e293b;
  border-radius: 24px;
  padding: 32px;
  width: 380px;
  position: relative;
  z-index: 10;
  backdrop-filter: blur(15px);
  -webkit-backdrop-filter: blur(15px);
  box-shadow:
    inset 0 40px 60px -8px rgba(99, 102, 241, 0.08),
    inset 0 0 12px -4px rgba(139, 92, 246, 0.08);
`;

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

export const Title = styled.h2`
  font-family: 'Orbitron', system-ui, sans-serif;
  font-size: 26px;
  font-weight: 700;
  color: white;
  text-align: center;
  margin-bottom: 4px;
  letter-spacing: 0.025em;
`;

export const Subtitle = styled.p`
  color: rgba(148, 163, 184, 0.8);
  font-size: 14px;
  text-align: center;
  margin-bottom: 8px;
`;

export const FieldLabel = styled.label`
  font-size: 13px;
  font-weight: 500;
  color: #cbd5e1;
  margin-bottom: 4px;
  display: block;
`;

export const InputWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;

  svg {
    position: absolute;
    left: 12px;
    color: #64748b;
    width: 18px;
    height: 18px;
    pointer-events: none;
  }
`;

export const Input = styled.input`
  width: 100%;
  padding: 11px 14px 11px 40px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: #0f172a80;
  color: white;
  outline: none;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;

  &::placeholder {
    color: #475569;
  }

  &:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
  }
`;

export const PrimaryButton = styled.button`
  width: 100%;
  height: 46px;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: linear-gradient(to right, #6366f1, #8b5cf6);
  color: white;
  transition: all 0.3s ease;
  margin-top: 4px;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.25);

  &:hover {
    filter: brightness(1.1);
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(99, 102, 241, 0.4);
  }
`;

export const Divider = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  color: #475569;
  font-size: 13px;

  &::before,
  &::after {
    content: "";
    flex: 1;
    height: 1px;
    background: rgba(255, 255, 255, 0.08);
  }
`;

export const GoogleButton = styled.button`
  width: 100%;
  height: 46px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: white;
  color: #1e293b;
  transition: all 0.3s ease;

  svg {
    height: 18px;
    width: 18px;
    flex-shrink: 0;
  }

  &:hover {
    background: #f1f5f9;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    transform: translateY(-1px);
  }
`;

export const Footer = styled.p`
  text-align: center;
  font-size: 13px;
  color: rgba(148, 163, 184, 0.7);
  margin-top: 8px;

  a {
    color: #818cf8;
    font-weight: 600;
    text-decoration: none;
    transition: color 0.2s;

    &:hover {
      color: #a5b4fc;
    }
  }
`;

export const ErrorBox = styled.div`
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.4);
  color: #f87171;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  text-align: center;
`;

// Dedicated wrapper for password field — avoids svg pointer-events conflict
const PasswordWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const PasswordIcon = styled.span`
  position: absolute;
  left: 12px;
  color: #64748b;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  pointer-events: none;
  z-index: 1;
`;

const PasswordInputField = styled.input`
  width: 100%;
  padding: 11px 44px 11px 40px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 12px;
  background: #0f172a80;
  color: white;
  outline: none;
  font-size: 14px;
  transition: border-color 0.2s, box-shadow 0.2s;
  box-sizing: border-box;

  &::placeholder { color: #475569; }

  &:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
  }
`;

const EyeButton = styled.button`
  position: absolute;
  right: 12px;
  background: none;
  border: none;
  cursor: pointer;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border-radius: 6px;
  transition: color 0.2s, background 0.2s;
  z-index: 2;

  &:hover {
    color: #a5b4fc;
    background: rgba(99, 102, 241, 0.1);
  }

  svg {
    pointer-events: none;
    width: 17px;
    height: 17px;
  }
`;

// Reusable password input with show/hide toggle
export const PasswordInput = ({ value, onChange, placeholder = '••••••••', name, required }) => {
  const [show, setShow] = React.useState(false);
  return (
    <PasswordWrapper>
      <PasswordIcon><Lock size={18} /></PasswordIcon>
      <PasswordInputField
        name={name}
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required={required}
        autoComplete={show ? 'off' : 'current-password'}
      />
      <EyeButton
        type="button"
        tabIndex={-1}
        onMouseDown={e => e.preventDefault()}
        onClick={() => setShow(s => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff /> : <Eye />}
      </EyeButton>
    </PasswordWrapper>
  );
};

export const GoogleIcon = () => (
  <svg viewBox="-3 0 262 262" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid">
    <path d="M255.878 133.451c0-10.734-.871-18.567-2.756-26.69H130.55v48.448h71.947c-1.45 12.04-9.283 30.172-26.69 42.356l-.244 1.622 38.755 30.023 2.685.268c24.659-22.774 38.875-56.282 38.875-96.027" fill="#4285F4" />
    <path d="M130.55 261.1c35.248 0 64.839-11.605 86.453-31.622l-41.196-31.913c-11.024 7.688-25.82 13.055-45.257 13.055-34.523 0-63.824-22.773-74.269-54.25l-1.531.13-40.298 31.187-.527 1.465C35.393 231.798 79.49 261.1 130.55 261.1" fill="#34A853" />
    <path d="M56.281 156.37c-2.756-8.123-4.351-16.827-4.351-25.82 0-8.994 1.595-17.697 4.206-25.82l-.073-1.73L15.26 71.312l-1.335.635C5.077 89.644 0 109.517 0 130.55s5.077 40.905 13.925 58.602l42.356-32.782" fill="#FBBC05" />
    <path d="M130.55 50.479c24.514 0 41.05 10.589 50.479 19.438l36.844-35.974C195.245 12.91 165.798 0 130.55 0 79.49 0 35.393 29.301 13.925 71.947l42.211 32.783c10.59-31.477 39.891-54.251 74.414-54.251" fill="#EB4335" />
  </svg>
);
