'use client'

import axios from "axios"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
import { Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

export default function Register() {
    const [formFields, setFormfields] = useState({
        firstname: '',
        lastname: '',
        email: '',
        password: ''
    })
    const [showpassword, setShowpassword] = useState(false)
    const router = useRouter()

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormfields({ ...formFields, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        await axios.post(`${API_URL}/api/auth/register`, formFields)
        router.push('/auth/login')
    }

    return (
        <div className="min-h-screen md:h-screen md:overflow-hidden w-full bg-neutral-950 grid grid-cols-1 md:grid-cols-2">

            <div className="relative flex flex-col justify-center px-8 py-12 sm:px-14 lg:px-20 overflow-hidden">
                <div className="pointer-events-none absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-[#AC4BC1]/15 blur-3xl" />
                <div className="absolute top-6 left-8 flex items-center gap-3">
                    <img
                        src="/Logo-memoraAI.png"
                        alt="MemoraAI Logo"
                        className="w-9 h-9 object-contain"
                    />
                    <span className="text-xl font-bold text-white tracking-tight">
                        MemoraAI
                    </span>
                </div>
                <form className="w-full max-w-md mx-auto space-y-6" onSubmit={handleSubmit}>
                    <div className="space-y-2">

                        <h1 className="text-4xl font-bold tracking-tight text-white">
                            Create your account
                        </h1>
                        <p className="text-sm text-neutral-400">
                            Already a member?{" "}
                            <Link href="/auth/login" className="text-[#FF5B31] hover:underline font-medium">
                                Sign in
                            </Link>
                        </p>
                    </div>

                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <input
                                type="text"
                                name="firstname"
                                placeholder="First name"
                                value={formFields.firstname}
                                onChange={handleChange}
                                required
                                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#FF5B31] focus:outline-none rounded-2xl px-4 py-3.5 text-sm text-white placeholder-neutral-500 transition"
                            />
                            <input
                                type="text"
                                name="lastname"
                                placeholder="Last name"
                                value={formFields.lastname}
                                onChange={handleChange}
                                required
                                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#FF5B31] focus:outline-none rounded-2xl px-4 py-3.5 text-sm text-white placeholder-neutral-500 transition"
                            />
                        </div>

                        <input
                            type="email"
                            name="email"
                            placeholder="Email address"
                            value={formFields.email}
                            onChange={handleChange}
                            required
                            className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#FF5B31] focus:outline-none rounded-2xl px-4 py-3.5 text-sm text-white placeholder-neutral-500 transition"
                        />

                        <div className="flex relative justify-end items-center">
                            <input
                                type={showpassword ? "text" : "password"}
                                name="password"
                                placeholder="Password"
                                value={formFields.password}
                                onChange={handleChange}
                                required
                                className="w-full bg-neutral-900 border border-neutral-800 focus:border-[#FF5B31] focus:outline-none rounded-2xl px-4 py-3.5 text-sm text-white placeholder-neutral-500 transition"
                            />
                            <button type="button" className="absolute px-4" onClick={() => setShowpassword(!showpassword)}>{showpassword ? <Eye className="w-5 h-5 text-gray-500 hover:text-gray-800 transition-colors cursor-pointer" />
                                : <EyeOff className="w-5 h-5 text-gray-500 hover:text-gray-800 transition-colors cursor-pointer" />
                            }</button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="w-full bg-[#FF5B31] hover:bg-[#e84e27] text-white font-semibold rounded-2xl px-6 py-3.5 text-sm transition cursor-pointer shadow-lg shadow-[#FF5B31]/20"
                    >
                        Create account
                    </button>
                </form>
            </div>


            <div className="hidden md:block relative overflow-hidden">
                <img
                    src="/Register-bg.png"
                    alt="MemoraAI Background"
                    className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-neutral-950 via-neutral-950/40 to-transparent" />
            </div>
        </div>
    )
}
