package ch.luma.auto

import android.util.AtomicFile
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.security.MessageDigest

// Device-only image snapshot, one file per account. No original names or captions.
internal class DraftPhotoStore(private val root:File) {
    companion object {
        private const val TTL=7L*86400000
        private const val MAX=5*1024*1024
        private val id=Regex("[A-Za-z0-9_-]{1,128}")
        private fun jpeg(bytes:ByteArray)=bytes.size in 3 until MAX&&bytes[0]==0xff.toByte()&&bytes[1]==0xd8.toByte()&&bytes[2]==0xff.toByte()
    }
    private fun file(uid:String):File {
        require(uid.isNotBlank())
        val digest=MessageDigest.getInstance("SHA-256").digest(uid.toByteArray(Charsets.UTF_8)).joinToString(""){"%02x".format(it.toInt() and 255)}
        return File(root,"$digest.bin")
    }
    @Synchronized fun prune(now:Long=System.currentTimeMillis()){
        root.listFiles()?.filter{it.isFile&&(it.lastModified()<=now-TTL||it.lastModified()>now)}?.forEach{it.delete()}
    }
    @Synchronized fun clear(uid:String){if(uid.isNotBlank())AtomicFile(file(uid)).delete()}
    @Synchronized fun save(uid:String,draftId:String,photos:List<ByteArray>,guard:()->Boolean):Boolean{
        require(id.matches(draftId)&&photos.size in 1..6&&photos.all(::jpeg))
        if(!guard())return false
        prune();root.mkdirs()
        val atomic=AtomicFile(file(uid));val stream=atomic.startWrite()
        return try{
            val out=DataOutputStream(stream)
            out.writeInt(1);out.writeUTF(draftId);out.writeLong(System.currentTimeMillis());out.writeInt(photos.size)
            photos.forEach{out.writeInt(it.size);out.write(it)};out.flush()
            if(!guard()){atomic.failWrite(stream);false}else{atomic.finishWrite(stream);true}
        }catch(error:Exception){atomic.failWrite(stream);throw error}
    }
    internal data class Snapshot(val draftId:String,val savedAt:Long,val expiresAt:Long,val photos:List<ByteArray>)
    @Synchronized fun load(uid:String,draftId:String,now:Long=System.currentTimeMillis()):List<ByteArray>? =
        readSnapshot(uid,draftId,now)?.photos

    @Synchronized fun exportSnapshot(uid:String,now:Long=System.currentTimeMillis()):Snapshot? =
        readSnapshot(uid,null,now)

    private fun readSnapshot(uid:String,draftId:String?,now:Long):Snapshot?{
        if((draftId!=null&&!id.matches(draftId))||uid.isBlank())return null
        prune(now)
        val atomic=AtomicFile(file(uid))
        return runCatching{
            DataInputStream(atomic.openRead()).use{input->
                require(input.readInt()==1)
                val storedId=input.readUTF();require(id.matches(storedId))
                if(draftId!=null&&storedId!=draftId)return null
                val saved=input.readLong();require(saved in (now-TTL+1)..now)
                val count=input.readInt();require(count in 1..6)
                val photos=List(count){val size=input.readInt();require(size in 3 until MAX);ByteArray(size).also{input.readFully(it);require(jpeg(it))}}
                require(input.read()==-1)
                Snapshot(storedId,saved,saved+TTL,photos)
            }
        }.getOrElse{atomic.delete();null}
    }
}
