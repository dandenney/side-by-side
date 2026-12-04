/** @type {import('tailwindcss').Config} */
module.exports = {
  // Gate hover: behind (hover: hover) and (pointer: fine) so taps don't leave sticky hover states
  future: { hoverOnlyWhenSupported: true },
  darkMode: "media",
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
  	container: {
  		center: true,
  		padding: '2rem',
  		screens: {
  			'2xl': '1400px'
  		}
  	},
  	extend: {
  		fontFamily: {
  			sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
  			display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif']
  		},
  		colors: {
  			paper: 'var(--paper)',
  			surface: {
  				DEFAULT: 'var(--surface)',
  				'2': 'var(--surface-2)'
  			},
  			ink: {
  				DEFAULT: 'var(--ink)',
  				soft: 'var(--ink-soft)',
  				faint: 'var(--ink-faint)'
  			},
  			line: {
  				DEFAULT: 'var(--line)',
  				soft: 'var(--line-soft)'
  			},
  			hue: {
  				DEFAULT: 'var(--hue)',
  				strong: 'var(--hue-strong)',
  				deep: 'var(--hue-deep)'
  			},
  			'on-hue': 'var(--on-hue)',
  			wash: 'var(--wash)',
  			tint: {
  				DEFAULT: 'var(--tint)',
  				ink: 'var(--tint-ink)'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		boxShadow: {
  			soft: 'var(--shadow-soft)',
  			pop: 'var(--shadow-pop)'
  		},
  		transitionTimingFunction: {
  			'out-quart': 'cubic-bezier(0.25, 1, 0.5, 1)',
  			'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
  			drawer: 'cubic-bezier(0.32, 0.72, 0, 1)'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: 0
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: 0
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
