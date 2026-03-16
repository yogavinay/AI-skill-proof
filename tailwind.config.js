/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                mono: ['Space Mono', 'monospace'],
                display: ['Syne', 'sans-serif'],
            },
            colors: {
                'electric-cyan': '#00e5ff',
                'neon-green': '#39ff14',
            }
        },
    },
    plugins: [],
}
