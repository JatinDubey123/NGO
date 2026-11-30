const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const raw = await response.text()
  let data = null
  if (raw) {
    try {
      data = JSON.parse(raw)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const error = new Error(data?.error || `Request failed (${response.status})`)
    error.status = response.status
    error.details = data?.details
    throw error
  }

  // A dev server without the api/ functions answers with index.html; fail loudly
  // instead of handing a page of HTML to the components.
  if (data === null) {
    throw new Error('The server sent an unexpected response. Is the API running?')
  }
  return data
}

export function formatINR(amountPaise) {
  return `₹${Math.round(Number(amountPaise || 0) / 100).toLocaleString('en-IN')}`
}

let checkoutPromise = null

export function loadCheckoutScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser window.'))
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (checkoutPromise) return checkoutPromise

  checkoutPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CHECKOUT_SRC
    script.async = true
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay)
      else reject(new Error('The payment window did not load. Please try again.'))
    }
    script.onerror = () => {
      checkoutPromise = null
      reject(new Error('Could not reach the payment service. Check your connection.'))
    }
    document.body.appendChild(script)
  })

  return checkoutPromise
}
