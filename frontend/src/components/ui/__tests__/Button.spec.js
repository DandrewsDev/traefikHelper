import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Button from '../Button.vue'

describe('Button', () => {
    it('renders with default props', () => {
        const wrapper = mount(Button)
        expect(wrapper.classes()).toContain('bg-primary')
        expect(wrapper.classes()).toContain('h-10') // md size
    })

    it('renders different variants', () => {
        const wrapper = mount(Button, { props: { variant: 'danger' } })
        expect(wrapper.classes()).toContain('bg-red-500/10')
    })

    it('renders different sizes', () => {
        const wrapper = mount(Button, { props: { size: 'sm' } })
        expect(wrapper.classes()).toContain('h-8')
    })

    it('renders block width', () => {
        const wrapper = mount(Button, { props: { block: true } })
        expect(wrapper.classes()).toContain('w-full')
    })

    it('renders slot content', () => {
        const wrapper = mount(Button, { slots: { default: 'Click Me' } })
        expect(wrapper.text()).toBe('Click Me')
    })
})
