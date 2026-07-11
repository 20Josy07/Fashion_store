import { API_URL, currentUserToken } from './app.js';

document.addEventListener('DOMContentLoaded', () => {
    const productsGrid = document.getElementById('products-grid');
    const emptyState = document.getElementById('products-empty');
    const searchInput = document.getElementById('search-input');
    const sortSelect = document.getElementById('sort-select');

    let allProducts = [];

    async function loadProducts() {
        try {
            const response = await fetch(`${API_URL}/products`);
            if (!response.ok) throw new Error('Error fetching products back-end');
            const result = await response.json();
            
            // Store products globally context for filtering
            allProducts = result.data;
            filterAndSort(); // initial render
        } catch (error) {
            productsGrid.innerHTML = '';
            emptyState.classList.remove('hidden');
        }
    }

    function filterAndSort() {
        if (!allProducts || allProducts.length === 0) return;

        const query = searchInput.value.toLowerCase().trim();
        const sortMode = sortSelect.value;

        // 1. Filter
        let filtered = allProducts.filter(item => 
            item.name.toLowerCase().includes(query) || 
            (item.description && item.description.toLowerCase().includes(query))
        );

        // 2. Sort
        switch (sortMode) {
            case 'price-asc':
                filtered.sort((a, b) => a.price - b.price);
                break;
            case 'price-desc':
                filtered.sort((a, b) => b.price - a.price);
                break;
            case 'name-asc':
                filtered.sort((a, b) => a.name.localeCompare(b.name));
                break;
            default:
                // Keep default upload order or sort by date if it exists
                break;
        }

        renderProducts(filtered);
    }

    // Attach real-time UI listeners
    searchInput.addEventListener('input', filterAndSort);
    sortSelect.addEventListener('change', filterAndSort);

    function updateCount(n) {
        const countEl = document.getElementById('products-count');
        const numberEl = document.getElementById('count-number');
        if (countEl && numberEl) {
            numberEl.textContent = n;
            countEl.classList.toggle('hidden', n === 0);
        }
    }

    function renderProducts(products) {
        productsGrid.innerHTML = '';
        if (products.length === 0) {
            const title = document.getElementById('empty-title');
            const subtitle = document.getElementById('empty-subtitle');
            const query = searchInput.value.trim();
            if (title) title.textContent = query ? 'Sin resultados para "' + query + '"' : 'No hay pulseras disponibles por ahora.';
            if (subtitle) subtitle.textContent = query ? 'Intenta con otra palabra o limpia la búsqueda.' : 'Vuelve pronto para descubrir nuevas creaciones.';
            emptyState.classList.remove('hidden');
            updateCount(0);
            return;
        } else {
            emptyState.classList.add('hidden');
            updateCount(products.length);
        }

        products.forEach((product, index) => {
            const imageUrl = product.image_url || 'https://images.unsplash.com/photo-1573408301145-b98c46544c64?ixlib=rb-4.0.3&auto=format&fit=crop&w=600&q=80';
            const formatter = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
            const isOutOfStock = product.stock <= 0;

            const card = document.createElement('article');
            card.className = `group bg-white rounded-3xl overflow-hidden border border-tierra-100/60 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg flex flex-col animate-fade-in`;
            card.style.animationDelay = `${(index % 8) * 0.05}s`;

            card.innerHTML = `
                <a href="/producto.html?id=${product.id}" class="block overflow-hidden">
                    <div class="relative aspect-square bg-tierra-50/80 overflow-hidden">
                        <img src="${imageUrl}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700">
                        ${isOutOfStock ? `
                            <div class="absolute inset-0 bg-white/80 backdrop-blur-[2px] flex items-center justify-center z-10">
                                <span class="bg-tierra-900 text-white text-[11px] font-semibold px-4 py-1.5 rounded-full tracking-wider">Agotado</span>
                            </div>
                        ` : ''}
                    </div>
                </a>
                <div class="p-4 sm:p-5 flex flex-col flex-grow">
                    <a href="/producto.html?id=${product.id}" class="block mb-1.5">
                        <h3 class="font-semibold text-tierra-900 text-sm leading-snug group-hover:text-tierra-600 transition-colors">${product.name}</h3>
                    </a>
                    ${product.description ? `<p class="text-tierra-500 text-xs mb-2 line-clamp-2 leading-relaxed">${product.description}</p>` : ''}
                    <p class="text-tierra-700 font-bold text-base mb-4">${formatter.format(product.price)}</p>
                    <button class="add-to-cart-btn mt-auto w-full py-2.5 rounded-full bg-tierra-900 text-white text-[0.8rem] font-semibold flex items-center justify-center gap-2 transition-all duration-200 hover:bg-tierra-700 hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:bg-tierra-900" ${isOutOfStock ? 'disabled' : ''}>
                        <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>
                        Agregar
                    </button>
                </div>
            `;
            productsGrid.appendChild(card);

            const btn = card.querySelector('.add-to-cart-btn');
            btn.addEventListener('click', (e) => {
                e.preventDefault(); // Prevent navigating if wrapped somehow
                handleAddToServerCart(btn, product);
            });
        });
    }

    async function handleAddToServerCart(button, productData) {
        if (!currentUserToken) {
            window.location.href = `/login.html`;
            return;
        }

        const originalText = button.innerHTML;
        button.innerHTML = `<svg class="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg> Espere...`;
        
        try {
            await fetch(`${API_URL}/cart/item`, {
                method: 'POST',
                headers: { 
                    'Authorization': `Bearer ${currentUserToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: productData.id,
                    product_name: productData.name,
                    price: productData.price,
                    image_url: productData.image_url,
                    quantity: 1
                })
            });

            button.classList.remove('bg-tierra-900');
            button.classList.add('bg-green-600');
            button.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> ¡Agregado!`;

            const event = new Event('cartUpdatedEvt');
            document.dispatchEvent(event);

            setTimeout(() => {
                button.classList.remove('bg-green-600');
                button.classList.add('bg-tierra-900');
                button.innerHTML = originalText;
            }, 1500);

        } catch (error) {
            button.innerHTML = `Intente de nuevo`;
            setTimeout(() => { button.innerHTML = originalText; }, 2000);
        }
    }

    loadProducts();
});
