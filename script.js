tailwind.config = {
    theme: {
        extend: {
            fontFamily: {
                manga: ['"Anime Ace BB"', 'Bangers', 'cursive'],
                panel: ['"Comic Neue"', 'cursive'],
                display: ['Inter', 'sans-serif'],
            },
            colors: {
                'manga-black': '#000000',
                'manga-white': '#ffffff',
                'manga-gray': '#e5e5e5',
                'manga-dark-gray': '#1a1a1a',
            },
            boxShadow: {
                'manga': '8px 8px 0px 0px rgba(0,0,0,1)',
                'manga-white': '8px 8px 0px 0px rgba(255,255,255,1)',
                'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)'
            }
        }
    }
}
