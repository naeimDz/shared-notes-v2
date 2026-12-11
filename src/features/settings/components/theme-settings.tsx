'use client';

import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Moon, Sun, Laptop } from "lucide-react";

export function ThemeSettings() {
    const { theme, setTheme } = useTheme();

    return (
        <Card>
            <CardHeader>
                <CardTitle>Appearance</CardTitle>
                <CardDescription>
                    Customize how the application looks on your device.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Button
                    variant={theme === 'light' ? 'default' : 'outline'}
                    className="flex flex-col items-center gap-2 h-24"
                    onClick={() => setTheme('light')}
                >
                    <Sun className="w-6 h-6" />
                    <span>Light</span>
                </Button>
                <Button
                    variant={theme === 'dark' ? 'default' : 'outline'}
                    className="flex flex-col items-center gap-2 h-24"
                    onClick={() => setTheme('dark')}
                >
                    <Moon className="w-6 h-6" />
                    <span>Dark</span>
                </Button>
                <Button
                    variant={theme === 'system' ? 'default' : 'outline'}
                    className="flex flex-col items-center gap-2 h-24"
                    onClick={() => setTheme('system')}
                >
                    <Laptop className="w-6 h-6" />
                    <span>System</span>
                </Button>
            </CardContent>
        </Card>
    );
}
