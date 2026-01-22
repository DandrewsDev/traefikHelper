import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Badge from '../Badge.vue'

describe('Badge', () => {
    it('renders default variant correctly', () => {
        const wrapper = mount(Badge)
        expect(wrapper.classes()).toContain('bg-surface')
        expect(wrapper.classes()).toContain('border-border')
    })

    it('renders success variant correctly', () => {
        const wrapper = mount(Badge, {
            props: { variant: 'success' }
        })
        expect(wrapper.classes()).toContain('bg-emerald-500/10')
    })

    it('renders slot content', () => {
        const wrapper = mount(Badge, {
            slots: { default: 'Test Badge' }
        })
        expect(wrapper.text()).toBe('Test Badge')
    })
})
