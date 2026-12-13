import Header from '@/components/public/Header'
import Footer from '@/components/public/Footer'
import ElasticRoot from '@/components/public/ElasticRoot'
import MotionProvider from '@/components/public/MotionProvider'

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // .public-root switches on the public palette (app/globals.css).
  return (
    <MotionProvider>
      <div className="public-root flex min-h-screen flex-col">
        <Header />
        <ElasticRoot className="flex flex-1 flex-col">
          <main className="flex-1">{children}</main>
          <Footer />
        </ElasticRoot>
      </div>
    </MotionProvider>
  )
}
