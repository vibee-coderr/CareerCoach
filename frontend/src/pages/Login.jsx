import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/useAuth";
import { apiErrorMessage } from "../utils/apiErrorMessage";

import "./Auth.css";

function Login() {

    const navigate = useNavigate();

    const { login } = useAuth();

    const [email, setEmail] = useState("");

    const [password, setPassword] = useState("");

    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {

        e.preventDefault();

        try {

            setLoading(true);

            const response = await api.post("/login", {

                email,

                password

            });

            login(response.data);

            navigate("/");

        }

        catch (err) {

            alert(apiErrorMessage(err, "Login failed. Check your email and password."));

        }

        finally {

            setLoading(false);

        }

    };

    return (

        <div className="auth-container">

            <div className="auth-card">

                <h1>AI Career Coach</h1>

                <p>

                    Welcome Back 👋

                </p>

                <form onSubmit={handleLogin}>

                    <input

                        type="email"

                        placeholder="Email"

                        value={email}

                        onChange={(e)=>setEmail(e.target.value)}

                        required

                    />

                    <input

                        type="password"

                        placeholder="Password"

                        value={password}

                        onChange={(e)=>setPassword(e.target.value)}

                        required

                    />

                    <button type="submit">

                        {

                            loading

                            ?

                            "Signing In..."

                            :

                            "Login"

                        }

                    </button>

                </form>

                <p className="forgot-password-link">
                    <Link to="/forgot-password">Forgot your password?</Link>
                </p>

                <p>

                    Don't have an account?

                    {" "}

                    <Link to="/register">

                        Register

                    </Link>

                </p>

            </div>

        </div>

    );

}

export default Login;
