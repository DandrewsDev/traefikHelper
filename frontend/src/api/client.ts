
export interface RouterConfig {
    name: string
    rule?: string
    service?: string
    entrypoints?: string
    middlewares?: string
    status?: string
    rawConfig: Record<string, string>
}

export interface SiteConfig {
    domain: string
    default_target?: string
}

class ApiClient {
    private async request<T>(url: string, options: RequestInit = {}): Promise<T> {
        const response = await fetch(url, options)
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('Unauthorized. Please login.')
            }
            throw new Error(`Request failed: ${response.statusText}`)
        }
        return response.json()
    }

    async getRouters(): Promise<Record<string, Record<string, string>>> {
        const data = await this.request<{ configs: Record<string, Record<string, string>> }>('/api/routers')
        return data.configs || {}
    }

    async getConfig(): Promise<SiteConfig> {
        return this.request<SiteConfig>('/api/config')
    }

    async saveRouter(name: string, config: Record<string, string>): Promise<void> {
        await this.request(`/api/routers/${name}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ config })
        })
    }

    async deleteRouter(name: string): Promise<void> {
        await this.request(`/api/routers/${name}`, {
            method: 'DELETE'
        })
    }
}

export const apiClient = new ApiClient()
