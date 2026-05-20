"use client"

import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

function AlertDialog({
  ...props
}: React.ComponentProps<typeof Dialog>) {
  return <Dialog {...props} />
}

function AlertDialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogTrigger>) {
  return <DialogTrigger {...props} />
}

function AlertDialogContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogContent>) {
  return (
    <DialogContent className={className} showCloseButton={false} {...props}>
      {children}
    </DialogContent>
  )
}

function AlertDialogHeader({
  ...props
}: React.ComponentProps<typeof DialogHeader>) {
  return <DialogHeader {...props} />
}

function AlertDialogFooter({
  ...props
}: React.ComponentProps<typeof DialogFooter>) {
  return <DialogFooter {...props} />
}

function AlertDialogTitle({
  ...props
}: React.ComponentProps<typeof DialogTitle>) {
  return <DialogTitle {...props} />
}

function AlertDialogDescription({
  ...props
}: React.ComponentProps<typeof DialogDescription>) {
  return <DialogDescription {...props} />
}

const AlertDialogAction = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button">
>(function AlertDialogAction(props, ref) {
  return <button ref={ref} {...props} />
})

const AlertDialogCancel = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<"button">
>(function AlertDialogCancel(props, ref) {
  return <button ref={ref} {...props} />
})

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
}
