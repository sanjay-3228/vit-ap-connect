"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <Button
        variant="outline"
        aria-label="Toggle theme"
        disabled
        className="theme-toggle border-border/80 bg-card/70 px-3"
      >
        <Moon className="size-4 theme-toggle-moon" />
        <span>Dark</span>
      </Button>
    )
  }

  const isDark = theme === "dark"

  return (
    <Button
      variant="outline"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="theme-toggle border-border/80 bg-card/70 px-3 backdrop-blur-xl"
    >
      {isDark ? (
        <Sun className="size-4 theme-toggle-sun" aria-hidden="true" />
      ) : (
        <Moon className="size-4 theme-toggle-moon" aria-hidden="true" />
      )}
      <span>{isDark ? "Light" : "Dark"}</span>
    </Button>
  )
}
