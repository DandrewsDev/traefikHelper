import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Modal from '../Modal.vue'

describe('Modal', () => {
    it('renders when show is true', () => {
        const wrapper = mount(Modal, {
            props: { show: true, title: 'My Modal' }
        })
        expect(wrapper.text()).toContain('My Modal')
        expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    })

    it('does not render when show is false', () => {
        const wrapper = mount(Modal, {
            props: { show: false }
        })
        // Transition keeps it in DOM but hidden or removed?
        // v-if="show" is on the root div inside Transition.
        // Transition stub might render nothing if show is false.
        // However, Vue Test Utils stubs Transition by default.
        expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    })

    it('emits close on clicking backdrop', async () => {
        const wrapper = mount(Modal, {
            props: { show: true }
        })

        // Backdrop is the first div inside the dialog (conceptually)
        // The structure is fixed div > backdrop div, panel div.
        const backdrop = wrapper.findAll('div').filter(d => d.classes().includes('bg-black/60'))[0]

        await backdrop.trigger('click')
        expect(wrapper.emitted('close')).toBeTruthy()
    })

    it('emits close on clicking close button', async () => {
        const wrapper = mount(Modal, {
            props: { show: true }
        })

        const closeBtn = wrapper.find('button')
        await closeBtn.trigger('click')
        expect(wrapper.emitted('close')).toBeTruthy()
    })

    it('renders slot content', () => {
        const wrapper = mount(Modal, {
            props: { show: true },
            slots: { default: '<div>Modal Content</div>' }
        })
        expect(wrapper.text()).toContain('Modal Content')
    })
})
