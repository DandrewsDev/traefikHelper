import type { RawConfig } from '@/lib/traefik'

export interface SiteConfig {
  domain: string
  default_target?: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  get unauthorized() {
    return this.status === 401
  }
}

class ApiClient {
  private async request<T>(url: string, options: RequestInit = {}): Promise<T> {
    let response: Response
    try {
      response = await fetch(url, options)
    } catch {
      throw new ApiError("Couldn't reach the server. Check that the backend is running.", 0)
    }

    if (!response.ok) {
      if (response.status === 401) {
        throw new ApiError('Your session has expired. Sign in again to continue.', 401)
      }
      // The backend answers errors with {"error": "..."}.
      let detail = ''
      try {
        detail = ((await response.json()) as { error?: string }).error ?? ''
      } catch {
        // Not JSON; fall back to the status text.
      }
      throw new ApiError(
        detail || `The server answered ${response.status} ${response.statusText}.`.trim(),
        response.status,
      )
    }
    return response.json() as Promise<T>
  }

  async getConfigs(): Promise<Record<string, RawConfig>> {
    const data = await this.request<{ configs: Record<string, RawConfig> | null }>('/api/routers')
    return data.configs ?? {}
  }

  async getSiteConfig(): Promise<SiteConfig> {
    return this.request<SiteConfig>('/api/config')
  }

  async saveConfig(name: string, config: RawConfig): Promise<void> {
    await this.request(`/api/routers/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    })
  }

  async deleteConfig(name: string): Promise<void> {
    await this.request(`/api/routers/${encodeURIComponent(name)}`, { method: 'DELETE' })
  }
}

export const apiClient = new ApiClient()
