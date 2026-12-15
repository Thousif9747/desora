import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { get, post } from '../api/client'
import { requestFcmToken } from '../utils/firebase'

const AuthContext = createContext(null)

function apiErrorMessage(data, fallback) {
  if (!data || typeof data === 'string') return fallback

  const messages = Object.values(data)
    .flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => typeof value === 'string' && value.trim())

  return messages.join(', ') || fallback
}

async function registerFcmToken() {
  try {
    const token = await requestFcmToken()
    if (token) {
      await post('/auth/update-fcm-token/', { token, device_type: 'web' })
    }
  } catch {
    // FCM registration failure should never block login
  }
}

async function removeFcmToken() {
  try {
    await post('/auth/remove-fcm-token/', {})
  } catch {
    // Best effort
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchProfile = useCallback(async () => {
    try {
      const res = await get('/auth/profile/')
      if (res.ok) {
        setUser(res.data)
        registerFcmToken()
      }
    } catch (error) {
      console.error('Unable to load the administrator session', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (import.meta.env.VITE_STOREFRONT_MODE === 'static') { setLoading(false); return }
    const t = localStorage.getItem('access_token')
    if (t) fetchProfile()
    else setLoading(false)
  }, [fetchProfile])

  async function login(identifier, password, phone = null) {
    const payload = typeof identifier === 'object'
      ? { ...identifier, password }
      : phone ? { phone, password } : { email: identifier, password }
    const res = await post('/auth/login/', payload)
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error('Too many login attempts. Please try again later.')
      }
      const data = res.data || {}
      throw new Error(
        data.detail || data.non_field_errors?.[0] || data.email?.[0]
        || data.phone?.[0] || data.password?.[0] || 'Login failed'
      )
    }
    localStorage.setItem('access_token', res.data.access)
    localStorage.setItem('refresh_token', res.data.refresh)
    setUser(res.data.user)
    // Register for push notifications after login
    registerFcmToken()
    return res.data
  }

  async function register(data) {
    const res = await post('/auth/register/', data)
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error('Too many registration attempts. Please try again later.')
      }
      throw new Error(apiErrorMessage(res.data, 'Registration failed'))
    }
    return res.data
  }

  async function logout() {
    // Remove FCM token from backend before clearing local state
    await removeFcmToken()
    const refresh = localStorage.getItem('refresh_token')
    if (refresh) {
      await post('/auth/logout/', { refresh }).catch(() => {})
    }
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    setUser(null)
  }

  async function sendOtp(email, purpose) {
    const res = await post('/auth/send-otp/', { email, purpose })
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error('Too many OTP requests. Please try again later.')
      }
      throw new Error(apiErrorMessage(res.data, 'Failed to send OTP'))
    }
    return res.data
  }

  async function verifyOtp(email, otp, purpose, phone=null) {
    const data = { email, otp, purpose }
    if (phone) data.phone = phone
    const res = await post('/auth/verify-otp/', data)
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'OTP verification failed'))
    }
    if (purpose === 'verify_email' && res.data.email_verified) {
      setUser(prev => prev ? { ...prev, email_verified: true } : prev)
    }
    if (purpose === 'verify_phone' && res.data.phone_verified) {
      setUser(prev => prev ? { ...prev, phone_verified: true } : prev)
    }
    return res.data
  }

  async function setPassword(email, otp, newPassword, confirmPassword, phone=null) {
    const data = {
      email, otp, new_password: newPassword, confirm_password: confirmPassword,
    }
    if (phone) data.phone = phone
    const res = await post('/auth/set-password/', data)
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'Failed to set password'))
    }
    return res.data
  }

  async function completeRegistration(email, otp) {
    const res = await post('/auth/complete-registration/', { email, otp })
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'Registration failed'))
    }
    return res.data
  }

  async function registerWithPhone(data) {
    const res = await post('/auth/register/', { ...data, channel: 'phone' })
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error('Too many registration attempts. Please try again later.')
      }
      throw new Error(apiErrorMessage(res.data, 'Registration failed'))
    }
    return res.data
  }

  async function completeRegistrationViaPhone(phone, otp) {
    const res = await post('/auth/complete-registration/', { phone, otp })
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'Registration failed'))
    }
    return res.data
  }

  async function sendOtpToPhone(phone, purpose) {
    const res = await post('/auth/send-otp/', { phone, purpose, channel: 'phone' })
    if (!res.ok) {
      if (res.status === 429) {
        throw new Error('Too many OTP requests. Please try again later.')
      }
      throw new Error(apiErrorMessage(res.data, 'Failed to send OTP'))
    }
    return res.data
  }

  async function verifyPhoneOtp(phone, otp, purpose) {
    const res = await post('/auth/verify-otp/', { phone, otp, purpose })
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'OTP verification failed'))
    }
    if (purpose === 'verify_phone' && res.data.phone_verified) {
      setUser(prev => prev ? { ...prev, phone_verified: true } : prev)
    }
    return res.data
  }

  async function updatePhone(phone, otp) {
    const res = await post('/auth/update-phone/', { phone, otp })
    if (!res.ok) {
      throw new Error(apiErrorMessage(res.data, 'Failed to update phone'))
    }
    setUser(prev => prev ? { ...prev, phone, phone_verified: true } : prev)
    return res.data
  }

  return (
    <AuthContext.Provider value={{
      user, loading, login, register, logout, fetchProfile,
      sendOtp, verifyOtp, setPassword, completeRegistration,
      registerWithPhone, completeRegistrationViaPhone,
      sendOtpToPhone, verifyPhoneOtp, updatePhone,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const c = useContext(AuthContext)
  if (!c) throw new Error('useAuth must be used within AuthProvider')
  return c
}
