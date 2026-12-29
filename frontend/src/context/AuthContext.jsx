import { useState } from "react";
import api from "../api";
import { AuthContext } from "./authContextValue";

export function AuthProvider({ children }) {

    const [user, setUser] = useState(() => {
        if (!localStorage.getItem("token")) return null;
        return {
            username: localStorage.getItem("username"),
            email: localStorage.getItem("email")
        };
    });
    const loading = false;

    const login = (data) => {

        localStorage.setItem(
            "token",
            data.access_token
        );

        localStorage.setItem(
            "username",
            data.username
        );

        localStorage.setItem(
            "email",
            data.email
        );

        api.defaults.headers.common["Authorization"] =
            `Bearer ${data.access_token}`;

        setUser({
            username: data.username,
            email: data.email
        });

    };

    const logout = () => {

    localStorage.clear();

    delete api.defaults.headers.common["Authorization"];

    setUser(null);

    window.location.href = "/login";

};

    return (

        <AuthContext.Provider
            value={{
                user,
                login,
                logout,
                loading
            }}
        >

            {children}

        </AuthContext.Provider>

    );

}

