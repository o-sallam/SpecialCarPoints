import { NextRequest, NextResponse } from 'next/server'
import { connectToDatabase } from '@/lib/mongodb'
import { getSession } from '@/lib/session'
import { BackupError, exportBackup, parseBackup, restoreBackup } from '@/lib/backup'

// Admin only. GET downloads a full backup of every collection as a JSON file.
export async function GET() {
  try {
    const session = await getSession()
    if (!session.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { db } = await connectToDatabase()
    const body = await exportBackup(db)
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') // YYYY-MM-DD-HH-mm (UTC)

    return new NextResponse(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="special-car-backup-${stamp}.json"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Admin only. POST replaces ALL backed-up data with the uploaded backup file.
export async function POST(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session.isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let data
    try {
      data = parseBackup(await request.text())
    } catch (error) {
      if (error instanceof BackupError) {
        return NextResponse.json({ error: error.message }, { status: 400 })
      }
      throw error
    }

    const { db } = await connectToDatabase()
    try {
      const counts = await restoreBackup(db, data)
      return NextResponse.json({ success: true, counts })
    } catch (error) {
      const message = error instanceof BackupError ? error.message : 'Restore failed.'
      return NextResponse.json({ error: message }, { status: 500 })
    }
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
