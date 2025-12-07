/**
 * AuthContext Module
 * -----------------------------------------------------
 * Provides authentication context and state management for the app.
 * Exposes user object, login, and logout functions via React context.
 * Includes AuthProvider component to wrap the app and supply auth state.
 * Includes useAuth hook for accessing authentication context in components.
 */

import { createContext, useContext, useState, type ReactNode } from "react";

// User object interface
interface User {
  username: string;
  role?: string;
  unitId?: string;
}

// Auth context interface
interface AuthContextType {
  user: User | null;                // Current user object or null if not logged in
  login: (user: User) => void;      // Function to log in a user
  logout: () => void;               // Function to log out the user
}

// Create the authentication context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// AuthProvider component to wrap the app and provide auth state
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  // State to hold the current user
  const [user, setUser] = useState<User | null>(null);

  // Function to log in a user
  const login = (userData: User) => setUser(userData);

  // Function to log out the user
  const logout = () => setUser(null);

  // Provide the user and auth functions to children components
  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use the authentication context
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
