import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardBody, CardHeader, CardTitle, Input, Button } from '../../components/ui';
import { useAuth } from '../../hooks/useAuth';
import type { UserRole } from '../../types/auth';

const dashboardPaths: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  HOD: '/hod/dashboard',
  TEACHER: '/teacher/dashboard',
  STUDENT: '/student/dashboard',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('TEACHER');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const trimmedEmail = email.trim();
    const selectedRole = role;

    if (!trimmedEmail || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);

      const apiUrl =
        import.meta.env.VITE_API_URL ||
        import.meta.env.VITE_API_BASE_URL ||
        'http://localhost:8080/api';

      const response = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const rawText = await response.text();
      let data: Record<string, any> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = {};
        }
      }

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Invalid email or password.');
      }

      if (!data.token || !data.userId || !data.role) {
        throw new Error('Invalid authentication response from server.');
      }

      // Role mismatch check against the role selected at submit time
      if (data.role !== selectedRole) {
        throw new Error(
            `Access Denied! This account is registered as ${data.role}. Please select the correct role.`
        );
      }

      const authenticatedUser = {
        id: data.userId,
        name: data.name || trimmedEmail.split('@')[0],
        email: data.email || trimmedEmail,
        role: data.role as UserRole,
      };

      login(authenticatedUser, data.token);
      navigate(dashboardPaths[authenticatedUser.role], { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-white to-indigo-100 p-4">
        <Card className="w-full max-w-md border border-slate-200 shadow-xl">
          <CardHeader>
            <div className="mb-3 flex justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white shadow-md">
                E
              </div>
            </div>
            <CardTitle>
              <div className="text-center">
                <h1 className="text-2xl font-bold text-slate-800">Welcome to EduFlow</h1>
                <p className="mt-2 text-sm font-normal text-slate-500">
                  Sign in to access your dashboard
                </p>
              </div>
            </CardTitle>
          </CardHeader>

          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-5">
              <Input
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  disabled={loading}
                  onChange={(e) => setEmail(e.target.value)}
              />

              <Input
                  label="Password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  disabled={loading}
                  onChange={(e) => setPassword(e.target.value)}
              />

              <div>
                <label htmlFor="role" className="mb-2 block text-sm font-medium text-slate-700">
                  Login As
                </label>
                <select
                    id="role"
                    value={role}
                    disabled={loading}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="TEACHER">Teacher</option>
                  <option value="HOD">Head of Department (HOD)</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>

              {error && (
                  <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</p>
              )}

              <Button type="submit" className="w-full" loading={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>

              <p className="text-center text-xs text-slate-400">
                EduFlow Management System
              </p>
            </form>
          </CardBody>
        </Card>
      </div>
  );
}