import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import RouterForm from '../RouterForm.vue'

describe('RouterForm', () => {
    const siteConfig = {
        domain: 'example.com',
        default_target: 'http://localhost:8080'
    }

    it('renders correctly', () => {
        const wrapper = mount(RouterForm, {
            props: { siteConfig }
        })
        expect(wrapper.find('input[placeholder="my-router"]').exists()).toBe(true)
        // Check for middleware input
        expect(wrapper.find('input[placeholder="auth-middleware, compression"]').exists()).toBe(true)
    })

    it('extracts middlewares from initial data', () => {
        const initialData = {
            name: 'test-router',
            rawConfig: {
                'traefik/http/routers/test-router/rule': 'Host(`test.example.com`)',
                'traefik/http/routers/test-router/middlewares': 'auth, rate-limit'
            }
        }
        const wrapper = mount(RouterForm, {
            props: { initialData, siteConfig }
        })

        // Find the middleware input and check value
        // The Input component implementation details matter here.
        // Assuming Input puts props onto the native input or similar.
        // However, v-model syncs with component instance data.
        // Let's check internal component state if easy, or lookup header/label.
        // Input component structure likely has an input element.

        // Let's use vm state for reliability in this unit test context if finding element is tricky without IDs
        // @ts-ignore
        expect(wrapper.vm.formData.middlewares).toBe('auth, rate-limit')
    })

    it('submits correct config including middlewares', async () => {
        const wrapper = mount(RouterForm, {
            props: { siteConfig }
        })

        // Set name
        const inputComponents = wrapper.findAllComponents({ name: 'Input' })
        // We know the order roughly, or can search by label/placeholder if we really want strict robustnes
        // Name is 0
        if (inputComponents[0]) {
            await inputComponents[0].vm.$emit('update:modelValue', 'new-router')
        }

        // Find Middlewares input. It has placeholder "auth-middleware, compression"
        // But finding component by prop is hard in test-utils without extra steps. 
        // We'll iterate or use state injection.

        // Update state directly for form filling in unit tests is often acceptable for logic verification
        // @ts-ignore
        wrapper.vm.formData.middlewares = 'test-middleware'
        // @ts-ignore
        wrapper.vm.formData.domain = 'test.example.com'
        // @ts-ignore
        wrapper.vm.formData.service = 'test-service'

        await wrapper.find('form').trigger('submit')

        const emitted = wrapper.emitted('submit')
        expect(emitted).toBeTruthy()
        if (emitted && emitted[0]) {
            const payload = emitted[0][0] as any
            expect(payload.name).toBe('new-router')
            expect(payload.config['traefik/http/routers/new-router/middlewares']).toBe('test-middleware')
        }
    })
})
