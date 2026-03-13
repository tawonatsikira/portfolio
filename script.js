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

document.addEventListener('DOMContentLoaded', () => {
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const closeMenuBtn = document.getElementById('close-menu-btn');
    const mobileMenu = document.getElementById('mobile-menu');
    const mobileLinks = document.querySelectorAll('.mobile-link');

    if (mobileMenuBtn && mobileMenu && closeMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.remove('hidden');
            mobileMenu.classList.add('flex');
            document.body.classList.add('overflow-hidden');
        });

        closeMenuBtn.addEventListener('click', () => {
            mobileMenu.classList.add('hidden');
            mobileMenu.classList.remove('flex');
            document.body.classList.remove('overflow-hidden');
        });

        mobileLinks.forEach(link => {
            link.addEventListener('click', () => {
                mobileMenu.classList.add('hidden');
                mobileMenu.classList.remove('flex');
                document.body.classList.remove('overflow-hidden');
            });
        });
    }
});
