// 前端项目根目录 /server/api/__sitemap__/urls.ts
import { defineSitemapEventHandler } from '#sitemap/server'
import type { SitemapUrl } from '@nuxtjs/sitemap'

const OG_IMAGE = 'https://img.petmemory.me/pet_bgs/og-cover.jpg'

export default defineSitemapEventHandler(async () => {
  const apiBase = 'https://api.petmemory.me'

  async function fetchAllPages<T>(endpoint: string): Promise<T[]> {
    let allItems: T[] = []
    let offset = 0
    const limit = 50
    let hasMore = true

    while (hasMore) {
      try {
        const res = await $fetch<{ items: T[]; total: number }>(
          `${apiBase}${endpoint}?limit=${limit}&offset=${offset}`
        )

        if (res && res.items && res.items.length > 0) {
          allItems = allItems.concat(res.items)
          offset += limit

          if (allItems.length >= res.total || res.items.length < limit) {
            hasMore = false
          }
        } else {
          hasMore = false
        }
      } catch (e) {
        console.error(`[Sitemap] fetch ${endpoint} failed`, e)
        hasMore = false
      }
    }
    return allItems
  }

  const [pets, articles] = await Promise.all([
    fetchAllPages<{ slug: string; name?: string; avatarUrl?: string | null; updatedAt?: string; createdAt?: string }>('/api/pets'),
    fetchAllPages<{ slug: string; title?: string; imageUrl?: string | null; updatedAt?: string; createdAt?: string }>('/api/articles')
  ])

  const staticUrls: SitemapUrl[] = [
    {
      loc: '/',
      changefreq: 'weekly',
      priority: 1.0,
      images: [{ loc: OG_IMAGE, title: 'Pet Memory - Virtual Pet Sanctuary' }],
    },
    {
      loc: '/about',
      changefreq: 'monthly',
      priority: 0.8,
      images: [{ loc: OG_IMAGE, title: 'About PetMemory' }],
    },
    {
      loc: '/articles',
      changefreq: 'daily',
      priority: 0.8,
      images: [{ loc: OG_IMAGE, title: 'Pet Memorial Articles & Guides' }],
    },
    {
      loc: '/pets',
      changefreq: 'daily',
      priority: 0.8,
      images: [{ loc: OG_IMAGE, title: 'All Pet Memorials' }],
    },
    {
      loc: '/pricing',
      changefreq: 'monthly',
      priority: 0.6,
      images: [{ loc: OG_IMAGE, title: 'Pricing & Keepsakes' }],
    },
    {
      loc: '/contact',
      changefreq: 'yearly',
      priority: 0.4,
      images: [{ loc: OG_IMAGE, title: 'Contact PetMemory' }],
    },
  ]

  const petUrls: SitemapUrl[] = pets.map(pet => ({
    loc: `/pets/${pet.slug}`,
    lastmod: pet.updatedAt || pet.createdAt || new Date().toISOString(),
    changefreq: 'weekly',
    priority: 0.7,
    images: pet.avatarUrl
      ? [{ loc: pet.avatarUrl, title: pet.name ? `${pet.name}'s Memorial` : 'Pet Memorial' }]
      : [{ loc: OG_IMAGE, title: 'Pet Memorial' }],
  }))

  const articleUrls: SitemapUrl[] = articles.map(article => ({
    loc: `/articles/${article.slug}`,
    lastmod: article.updatedAt || article.createdAt || new Date().toISOString(),
    changefreq: 'monthly',
    priority: 0.6,
    images: article.imageUrl
      ? [{ loc: article.imageUrl, title: article.title || 'Article' }]
      : [{ loc: OG_IMAGE, title: 'Pet Memorial Article' }],
  }))

  return [...staticUrls, ...petUrls, ...articleUrls]
})